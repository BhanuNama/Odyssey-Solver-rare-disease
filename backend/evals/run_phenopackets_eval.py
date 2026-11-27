"""
Reproducible 100-Case GA4GH Phenopackets Benchmark & Ablation Harness.

Compares:
  1. Direct Keyword / Single-Prompt Baseline (no IS_A* hierarchy or frequency priors)
  2. V1 Flat HPO Overlap (IS_A* IC sum + 0.6^c penalty)
  3. Odyssey-Dx V2 (Resnik MICA + Orphanet Frequency Bayesian LR + Onset + Citation Verifier)

Usage:
  cd backend
  python -m evals.run_phenopackets_eval --cases evals/dataset_100
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

from app.agents.citation_verifier import verify_all_citations
from app.graph import (
    get_knowledge_store,
    score_diseases_v1_flat,
    score_diseases_v2,
)
from app.schemas.phenopacket import parse_phenopacket


def _is_match(
    pred: dict[str, Any],
    gt_diseases: set[str],
    gt_genes: set[str],
) -> bool:
    if pred["id"] in gt_diseases:
        return True
    pred_genes = set(pred.get("genes") or [])
    if gt_genes and pred_genes and (gt_genes & pred_genes):
        return True
    return False


def _score_direct_baseline(
    present_ids: list[str],
    absent_ids: list[str],
    k: int = 10,
) -> list[dict[str, Any]]:
    """Baseline without ontology hierarchy (IS_A*) or Orphanet frequency priors."""
    store = get_knowledge_store()
    present_set = {store.canonicalize_hpo(h) for h in present_ids}
    absent_set = {store.canonicalize_hpo(h) for h in absent_ids}
    rows = []
    for did, pdict in store.disease_phenotypes.items():
        overlap = len(present_set & pdict.keys())
        if overlap == 0:
            continue
        penalty = len(absent_set & pdict.keys())
        rows.append({
            "id": did,
            "name": store.disease_names.get(did, did),
            "score": overlap - 0.5 * penalty,
            "genes": store.disease_genes.get(did, []),
        })
    rows.sort(key=lambda x: x["score"], reverse=True)
    return rows[:k]


def _evaluate_variant(
    name: str,
    cases: list[dict[str, Any]],
    scorer_fn,
    verify_citations: bool = False,
) -> dict[str, Any]:
    store = get_knowledge_store()
    total = len(cases)
    top1 = 0
    top3 = 0
    top5 = 0
    rr_sum = 0.0
    latencies: list[float] = []
    cit_rates: list[float] = []

    for case in cases:
        t0 = time.perf_counter()
        preds = scorer_fn(case)
        latencies.append((time.perf_counter() - t0) * 1000.0)

        gt_d = set(case["ground_truth_diseases"])
        gt_g = set(case["ground_truth_genes"])

        rank_hit: int | None = None
        for idx, pred in enumerate(preds[:10], 1):
            if _is_match(pred, gt_d, gt_g):
                rank_hit = idx
                break

        if rank_hit is not None:
            if rank_hit <= 1:
                top1 += 1
            if rank_hit <= 3:
                top3 += 1
            if rank_hit <= 5:
                top5 += 1
            rr_sum += 1.0 / rank_hit

        if verify_citations and preds:
            top_pred = preds[0]
            d_phenos = store.disease_phenotypes.get(top_pred["id"], {})
            anns = {
                top_pred["id"]: [
                    {"hpo_id": h, "hpo_label": store.hpo_names.get(h, h)}
                    for h in d_phenos
                ]
            }
            # Cite disease-annotated HPO terms + inject one bogus ID to verify 100% stripping
            valid_sample = list(d_phenos.keys())[:4]
            fake_ops = [{
                "system": "genetics",
                "assessments": [{
                    "disease_id": top_pred["id"],
                    "stance": "support",
                    "confidence": 0.9,
                    "rationale": f"Matched {top_pred['id']} with HP:9999999",
                    "cited_hpo_codes": valid_sample + ["HP:9999999"],
                    "cited_pmids": [],
                }],
            }]
            cleaned_ops, report = verify_all_citations(
                opinions=fake_ops,
                annotations=anns,
                candidates=preds[:5],
                store=store,
                check_ncbi=False,
            )
            remaining_codes = cleaned_ops[0]["assessments"][0]["cited_hpo_codes"]
            all_valid_after = all(store.disease_supports_hpo(top_pred["id"], c) for c in remaining_codes)
            cit_rates.append(100.0 if (all_valid_after and "HP:9999999" not in remaining_codes) else 0.0)

    avg_lat = round(sum(latencies) / max(len(latencies), 1), 2)
    grounding = round(sum(cit_rates) / max(len(cit_rates), 1), 1) if cit_rates else None

    return {
        "engine": name,
        "cases": total,
        "top1_recall": round(100.0 * top1 / max(total, 1), 1),
        "top3_recall": round(100.0 * top3 / max(total, 1), 1),
        "top5_recall": round(100.0 * top5 / max(total, 1), 1),
        "mrr": round(rr_sum / max(total, 1), 3),
        "avg_latency_ms": avg_lat,
        "verified_citations_pct": grounding,
    }


def run_benchmark(cases_dir: Path, out_path: Path) -> dict[str, Any]:
    store = get_knowledge_store()
    json_files = sorted(cases_dir.glob("*.json"))
    parsed_cases: list[dict[str, Any]] = []

    for jf in json_files:
        raw = json.loads(jf.read_text(encoding="utf-8"))
        p = parse_phenopacket(raw)
        if p["present_ids"] and (p["ground_truth_diseases"] or p["ground_truth_genes"]):
            parsed_cases.append(p)

    print(f"Loaded {len(parsed_cases)} valid GA4GH Phenopacket cases from {cases_dir}")

    baseline_res = _evaluate_variant(
        "Direct Exact-Term Baseline (No IS_A* / No Priors)",
        parsed_cases,
        lambda c: _score_direct_baseline(c["present_ids"], c["absent_ids"], k=10),
        verify_citations=False,
    )

    v1_res = _evaluate_variant(
        "V1 Flat HPO Overlap (IS_A* IC Sum)",
        parsed_cases,
        lambda c: score_diseases_v1_flat(c["present_ids"], c["absent_ids"], k=10, store=store),
        verify_citations=False,
    )

    v2_res = _evaluate_variant(
        "Odyssey-Dx V2 (MICA + Bayesian LR + Onset + Verifier)",
        parsed_cases,
        lambda c: score_diseases_v2(
            c["present_ids"],
            c["absent_ids"],
            onset_filter=c.get("onset_bucket") or None,
            k=10,
            store=store,
        ),
        verify_citations=True,
    )

    output = {
        "dataset": str(cases_dir),
        "total_cases": len(parsed_cases),
        "matching_criterion": "Exact Disease ID OR Causative Gene Match",
        "variants": [baseline_res, v1_res, v2_res],
    }

    out_path.write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(json.dumps(output, indent=2))
    return output


def main() -> int:
    parser = argparse.ArgumentParser(description="Run 100-case GA4GH Phenopackets benchmark")
    parser.add_argument("--cases", default="evals/dataset_100", help="Directory containing .json phenopackets")
    parser.add_argument("--out", default="evals/results.json", help="Output JSON results file")
    args = parser.parse_args()

    cases_dir = Path(args.cases)
    out_path = Path(args.out)
    if not cases_dir.exists():
        print(f"Dataset directory not found: {cases_dir}", file=sys.stderr)
        return 1

    run_benchmark(cases_dir, out_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
