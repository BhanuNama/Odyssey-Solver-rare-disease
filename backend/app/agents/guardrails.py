"""
Deterministic Clinical Guardrails, Divergence Detection, and
Cost-vs-Yield Testing Roadmap for Odyssey-Dx V2.
"""

from __future__ import annotations

from typing import Any

from app.graph.knowledge_store import OntologyKnowledgeStore, get_knowledge_store
from app.scoring import matches_disease


def check_contradictions(
    candidates: list[dict[str, Any]],
    phenotypes: list[dict[str, Any]],
    annotations: dict[str, list[dict[str, Any]]],
    store: OntologyKnowledgeStore | None = None,
) -> tuple[list[dict[str, Any]], bool]:
    """
    Flag candidates annotated with findings the patient explicitly lacks.
    Marks `obligate_contradiction=True` if an absent finding has P(f|D) >= 0.80
    (Obligate / Very Frequent hallmark).
    """
    absent_ids = {
        p["hpo_id"] for p in phenotypes
        if p.get("negated", False) and p.get("hpo_id")
    }
    if not absent_ids:
        return [], False

    if store is None:
        store = get_knowledge_store()

    flags: list[dict[str, Any]] = []
    has_obligate_contradiction = False

    for candidate in candidates[:5]:
        did = candidate["id"]
        d_phenos = store.disease_phenotypes.get(did, {})
        ann_map = {ann.get("hpo_id", ""): ann for ann in annotations.get(did, [])}

        contradicted = []
        obligate_hits = []
        for nid in sorted(absent_ids):
            if nid in d_phenos or nid in ann_map or store.disease_supports_hpo(did, nid):
                contradicted.append(nid)
                prob = d_phenos.get(nid, 0.5)
                if prob >= 0.80:
                    obligate_hits.append(nid)

        if obligate_hits:
            has_obligate_contradiction = True
            flags.append({
                "disease_id": did,
                "severity": "major",
                "category": "obligate_contradiction",
                "reason": (
                    f"Obligate/Very-Frequent Contradiction on {candidate['name']}: "
                    f"patient explicitly lacks hallmark finding(s) {', '.join(obligate_hits)}"
                ),
            })
        elif contradicted:
            flags.append({
                "disease_id": did,
                "severity": "major",
                "category": "contradiction",
                "reason": (
                    f"{candidate['name']} is annotated with excluded finding(s): "
                    f"{', '.join(contradicted)}"
                ),
            })

    return flags, has_obligate_contradiction


def check_onset_mismatches(
    candidates: list[dict[str, Any]],
    patient_onset_bucket: str,
) -> list[dict[str, Any]]:
    """Flag top candidates whose Orphanet onset profile conflicts with the patient's age of onset."""
    if not patient_onset_bucket:
        return []
    flags: list[dict[str, Any]] = []
    for c in candidates[:5]:
        buckets = c.get("onset_buckets") or []
        if buckets and patient_onset_bucket not in buckets:
            flags.append({
                "disease_id": c["id"],
                "severity": "minor",
                "category": "onset_mismatch",
                "reason": (
                    f"Onset mismatch for {c['name']}: patient onset '{patient_onset_bucket}' "
                    f"differs from Orphanet typical onset ({', '.join(buckets)})"
                ),
            })
    return flags


def check_unexplained(
    candidates: list[dict[str, Any]],
    phenotypes: list[dict[str, Any]],
    top_n: int = 5,
) -> list[dict[str, Any]]:
    """Flag top candidates leaving more than half of present patient findings unexplained."""
    present_ids = {
        p["hpo_id"] for p in phenotypes
        if not p.get("negated", False) and p.get("hpo_id")
    }
    if not present_ids:
        return []

    flags: list[dict[str, Any]] = []
    for candidate in candidates[:top_n]:
        matched = set(candidate.get("matched_hpo", []))
        unexplained = present_ids - matched
        if len(unexplained) > len(present_ids) / 2:
            flags.append({
                "disease_id": candidate["id"],
                "severity": "minor",
                "category": "unexplained_findings",
                "reason": (
                    f"{candidate['name']} leaves {len(unexplained)} of "
                    f"{len(present_ids)} findings unexplained"
                ),
            })
    return flags


def check_specialist_divergence(
    opinions: list[dict[str, Any]],
    candidates: list[dict[str, Any]],
) -> tuple[bool, list[dict[str, Any]]]:
    """
    Algorithm 4 (Part A): Divergence Gate.
    Detects whether specialists disagree strongly on Top-2 candidates
    (e.g., high-confidence support vs oppose on Rank #1 or Rank #2).
    """
    if not opinions or not candidates:
        return False, []

    flags: list[dict[str, Any]] = []
    divergent = False

    for c in candidates[:2]:
        did = c["id"]
        dname = c.get("name", "")
        supporters = []
        opposers = []
        for op in opinions:
            sys_name = op.get("system", "unknown")
            for a in op.get("assessments", []):
                if matches_disease(a.get("disease_id", ""), did, dname):
                    stance = str(a.get("stance", "neutral")).lower()
                    conf = float(a.get("confidence", 0.5))
                    if stance == "support" and conf >= 0.6:
                        supporters.append(sys_name)
                    elif stance == "oppose" and conf >= 0.55:
                        opposers.append(sys_name)
        if supporters and opposers:
            divergent = True
            flags.append({
                "disease_id": did,
                "severity": "minor",
                "category": "specialist_divergence",
                "reason": (
                    f"Specialist divergence on {dname}: supported by {', '.join(supporters)} "
                    f"but opposed by {', '.join(opposers)}"
                ),
            })

    return divergent, flags


def build_testing_roadmap(
    ranking: list[dict[str, Any]],
    phenotypes: list[dict[str, Any]],
    patient_onset_bucket: str = "",
) -> dict[str, Any]:
    """
    Generate a Cost-vs-Yield Testing Roadmap:
      Tier 1: Rapid Screening Labs & Targeted Clinical Exams
      Tier 2: Targeted Single-Gene / Multi-Gene Panel Sequencing
      Tier 3: Trio Whole-Exome / Whole-Genome Sequencing (WES/WGS)
    """
    systems = {p.get("system", "other") for p in phenotypes if not p.get("negated")}
    tier1: list[str] = []
    if "musculoskeletal" in systems or "metabolic" in systems:
        tier1.append("Serum Creatine Kinase (CK), AST/ALT, Lactate & Pyruvate, Plasma Amino Acids / Urine Organic Acids")
    if "cardiology" in systems:
        tier1.append("12-lead ECG & Transthoracic Echocardiogram (aortic root Z-score / LV hypertrophy)")
    if "neurology" in systems:
        tier1.append("Brain MRI (structural / white-matter pattern) & Video EEG if paroxysmal events suspected")
    if "sensory" in systems:
        tier1.append("Slit-lamp Ophthalmology exam (ectopia lentis / optic atrophy) & Pure-tone Audiometry")
    if not tier1:
        tier1.append("Comprehensive Metabolic Panel, Serum CK, Lactate, and targeted organ-system imaging")

    top_genes: list[str] = []
    for r in ranking[:3]:
        for g in (r.get("genes") or []):
            if g not in top_genes:
                top_genes.append(g)

    if top_genes:
        tier2 = [
            f"Targeted Rare Disease Gene Panel covering top candidate genes: {', '.join(top_genes[:8])}",
            "Include deletion/duplication (MLPA / CNV) analysis when neuromuscular or dosage-sensitive loci are prioritized",
        ]
    else:
        tier2 = ["Targeted phenotype-driven clinical exome sub-panel for top-ranked differential"]

    tier3 = [
        "Trio Whole-Exome Sequencing (Proband + Parents) if Tier 1 screening and Tier 2 panel are non-diagnostic",
        "Consider Whole-Genome Sequencing (WGS) or RNA-seq for deep intronic / structural variants in unresolved cases",
    ]

    onset_summary = (
        f"Prioritized for '{patient_onset_bucket}' onset window via Orphanet natural-history priors."
        if patient_onset_bucket
        else "No explicit onset age constraint applied; all Orphanet onset windows evaluated."
    )

    return {
        "tier1_screening": tier1,
        "tier2_gene_panel": tier2,
        "tier3_exome": tier3,
        "onset_summary": onset_summary,
    }


def generate_next_steps(
    ranking: list[dict[str, Any]],
    annotations: dict[str, list[dict[str, Any]]],
    phenotypes: list[dict[str, Any]],
    clarifying_questions: list[dict[str, Any]] | None = None,
    patient_onset_bucket: str = "",
) -> dict[str, Any]:
    """Generate V2 NextSteps combining differentiating phenotypes, Shannon IG questions, and Lab Roadmap."""
    present_ids = {
        p["hpo_id"] for p in phenotypes
        if not p.get("negated", False) and p.get("hpo_id")
    }

    examine_next: list[str] = []
    still_unexplained: list[str] = []

    if ranking:
        top = ranking[0]
        top_ann_ids = {ann.get("hpo_id", "") for ann in annotations.get(top["id"], [])}
        top_matched = set(top.get("matched_hpo", []))
        unexplained_ids = present_ids - top_matched
        id_to_label = {p["hpo_id"]: p.get("hpo_label", p["hpo_id"]) for p in phenotypes}
        still_unexplained = [id_to_label.get(uid, uid) for uid in sorted(unexplained_ids)]

        if len(ranking) >= 2:
            runner = ranking[1]
            runner_ann_ids = {ann.get("hpo_id", "") for ann in annotations.get(runner["id"], [])}
            differentiating = top_ann_ids - runner_ann_ids - present_ids
            ann_id_to_label = {
                ann.get("hpo_id", ""): ann.get("hpo_label", ann.get("hpo_id", ""))
                for ann in annotations.get(top["id"], [])
            }
            examine_next = [ann_id_to_label.get(fid, fid) for fid in sorted(differentiating)][:8]

    roadmap = build_testing_roadmap(ranking, phenotypes, patient_onset_bucket)

    note = "Investigational clinical decision support only. Confirm all molecular findings with a certified clinical geneticist."
    if not ranking:
        if not phenotypes:
            note = "No recognizable clinical phenotypes detected. Enter clinical observations, lab values, or upload a GA4GH .phenopacket.json file."
        else:
            note = "Phenotypes were extracted, but no candidate disorder met threshold criteria."

    return {
        "examine_next": examine_next,
        "still_unexplained": still_unexplained,
        "clarifying_questions": clarifying_questions or [],
        "testing_roadmap": roadmap,
        "note": note,
    }
