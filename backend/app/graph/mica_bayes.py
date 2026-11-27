"""
Algorithms 1 & 2 for Odyssey-Dx V2:
  - Algorithm 1: Resnik Most Informative Common Ancestor (MICA) similarity over IS_A* closures
  - Algorithm 2: Orphanet Frequency-Weighted Bayesian Likelihood Ratio (LR+ / LR-)
  - Age-of-Onset compatibility filtering
  - V1 Flat Overlap baseline (used by the 100-case ablation benchmark)
"""

from __future__ import annotations

import math
from typing import Any

from app.config import CANDIDATES_KEPT, CONTRADICTION_FACTOR
from app.graph.knowledge_store import OntologyKnowledgeStore, get_knowledge_store


def _clamp_prob(p: float) -> float:
    return max(0.005, min(0.995, p))


def compute_mica_term_similarity(
    query_hpo: str,
    disease_id: str,
    store: OntologyKnowledgeStore,
) -> tuple[float, float, str]:
    """
    Compute max_{d in D} IC(MICA(q, d)) for a single patient phenotype q and disease D.

    Returns:
      (mica_ic, normalized_ratio, best_ancestor_id)
    """
    q = store.canonicalize_hpo(query_hpo)
    q_anc = store.ancestors.get(q)
    if not q_anc:
        return 0.0, 0.0, ""
    d_anc = store.disease_ancestors.get(disease_id)
    if not d_anc:
        return 0.0, 0.0, ""

    common = q_anc & d_anc
    if not common:
        return 0.0, 0.0, ""

    best_anc = max(common, key=lambda aid: store.ic.get(aid, 0.0))
    best_ic = store.ic.get(best_anc, 0.0)
    q_ic = max(store.ic.get(q, best_ic), 1e-6)
    ratio = min(1.0, best_ic / q_ic)
    return best_ic, ratio, best_anc


def score_diseases_v2(
    present_ids: list[str],
    absent_ids: list[str] | None = None,
    onset_filter: str | None = None,
    hard_onset_filter: bool = False,
    k: int = CANDIDATES_KEPT,
    store: OntologyKnowledgeStore | None = None,
) -> list[dict[str, Any]]:
    """
    Rank rare diseases using:
      1. Algorithm 1 — Resnik MICA ontology hierarchy similarity
      2. Algorithm 2 — Orphanet frequency-weighted Bayesian LR+ / LR- updates
      3. Age-of-onset compatibility adjustment & calibrated 0-100% posteriors
    """
    if store is None:
        store = get_knowledge_store()
    absent_ids = absent_ids or []

    clean_present = []
    seen_p = set()
    for hid in present_ids:
        cid = store.canonicalize_hpo(hid)
        if cid in store.hpo_names and cid not in seen_p:
            seen_p.add(cid)
            clean_present.append(cid)

    clean_absent = []
    seen_a = set()
    for hid in absent_ids:
        cid = store.canonicalize_hpo(hid)
        if cid in store.hpo_names and cid not in seen_a and cid not in seen_p:
            seen_a.add(cid)
            clean_absent.append(cid)

    if not clean_present:
        return []

    # Candidate generation via inverted ancestor index:
    # Only ancestors with IC >= 0.8 can produce a valid MICA match, avoiding scanning
    # thousands of unrelated diseases attached to broad root classes.
    candidate_pool: set[str] = set()
    for q in clean_present:
        for anc in store.ancestors.get(q, (q,)):
            if store.ic.get(anc, 0.0) >= 0.8:
                candidate_pool.update(store.ancestor_to_diseases.get(anc, ()))

    if not candidate_pool:
        for q in clean_present:
            for anc in store.ancestors.get(q, (q,)):
                if store.ic.get(anc, 0.0) >= 0.05:
                    candidate_pool.update(store.ancestor_to_diseases.get(anc, ()))

    if not candidate_pool:
        return []

    norm_onset = onset_filter.strip().lower() if onset_filter else ""

    # Uniform rare-disease prior log-odds
    prior_p = 1.0 / store.num_diseases
    base_log_odds = math.log(prior_p / (1.0 - prior_p))

    q_count = len(clean_present)
    max_query_ic = sum(max(store.ic.get(q, 1.0), 0.5) for q in clean_present) / q_count

    # Pre-sort each query term's ancestors by descending IC so MICA lookup per disease
    # short-circuits on the first hit without set intersections.
    q_meta: list[tuple[str, float, list[str]]] = []
    for q in clean_present:
        bg_q = _clamp_prob(store.bg_prob.get(q, 0.01))
        sorted_ancs = sorted(
            store.ancestors.get(q, (q,)),
            key=lambda aid: store.ic.get(aid, 0.0),
            reverse=True,
        )
        q_meta.append((q, bg_q, sorted_ancs))

    scored_entries: list[dict[str, Any]] = []

    for did in candidate_pool:
        d_onsets = store.disease_onsets.get(did, [])
        onset_compatible = True
        if norm_onset and d_onsets:
            onset_compatible = norm_onset in d_onsets
            if hard_onset_filter and not onset_compatible:
                continue

        d_phenos = store.disease_phenotypes.get(did, {})
        d_anc = store.disease_ancestors.get(did, frozenset())

        # Algorithm 1: Resnik MICA Similarity
        mica_sum = 0.0
        matched_hpo: list[str] = []
        log_lr_total = 0.0

        for q, bg_q, sorted_ancs in q_meta:
            if q in d_phenos:
                # Direct annotation match
                best_ic = store.ic.get(q, 1.0)
                mica_sum += best_ic
                matched_hpo.append(q)
                p_f_given_d = _clamp_prob(d_phenos[q])
                lr_pos = p_f_given_d / bg_q
                log_lr_total += math.log(max(0.2, min(lr_pos, 80.0)))
            else:
                best_anc = ""
                for aid in sorted_ancs:
                    if aid in d_anc:
                        best_anc = aid
                        break
                best_ic = store.ic.get(best_anc, 0.0) if best_anc else 0.0
                q_ic = max(store.ic.get(q, best_ic), 1e-6)
                sim_ratio = min(1.0, best_ic / q_ic) if best_anc else 0.0
                mica_sum += best_ic
                if best_anc and best_ic >= 0.8 and sim_ratio >= 0.30:
                    matched_hpo.append(q)
                    p_anc = d_phenos.get(best_anc, 0.50)
                    p_eff = _clamp_prob(sim_ratio * p_anc + (1.0 - sim_ratio) * bg_q)
                    lr_pos = p_eff / bg_q
                    log_lr_total += math.log(max(0.5, min(lr_pos, 40.0)))
                else:
                    log_lr_total += math.log(0.65)

        mica_resnik = mica_sum / q_count
        mica_norm = min(1.0, mica_resnik / max(max_query_ic, 1e-6))

        # Algorithm 2: Absent findings (LR-)
        contradicted_hpo: list[str] = []
        for nid in clean_absent:
            bg_n = _clamp_prob(store.bg_prob.get(nid, 0.02))
            p_n_given_d: float | None = None
            if nid in d_phenos:
                p_n_given_d = d_phenos[nid]
            elif nid in d_anc:
                # Disease has a descendant of the excluded term; find max frequency among descendants
                desc_probs = [
                    prob for dh, prob in d_phenos.items()
                    if nid in store.ancestors.get(dh, ())
                ]
                if desc_probs:
                    p_n_given_d = max(desc_probs)

            if p_n_given_d is not None and p_n_given_d > 0.05:
                contradicted_hpo.append(nid)
                p_nd = _clamp_prob(p_n_given_d)
                lr_neg = (1.0 - p_nd) / max(1.0 - bg_n, 0.05)
                log_lr_total += math.log(max(0.01, min(lr_neg, 1.0)))

        # Age-of-onset likelihood adjustment
        if norm_onset and d_onsets:
            if onset_compatible:
                log_lr_total += 0.65
            else:
                log_lr_total -= 1.85

        # Combined log-odds blends Bayesian LR with Resnik MICA semantic density
        log_odds = base_log_odds + log_lr_total + 0.55 * mica_sum
        raw_score = log_lr_total + 0.55 * mica_sum

        scored_entries.append({
            "id": did,
            "name": store.disease_names.get(did, did),
            "raw_score": raw_score,
            "log_odds": round(log_odds, 4),
            "mica_score": round(mica_resnik, 4),
            "mica_norm": round(mica_norm, 4),
            "matched_hpo": matched_hpo,
            "contradicted_hpo": contradicted_hpo,
            "genes": store.disease_genes.get(did, []),
            "onset_buckets": d_onsets,
            "onset_compatible": onset_compatible,
        })

    # Sort descending by composite raw score, tie-breaking by matched count & MICA
    scored_entries.sort(
        key=lambda e: (e["raw_score"], len(e["matched_hpo"]), e["mica_score"]),
        reverse=True,
    )
    top = scored_entries[:k]
    if not top:
        return []

    # Calibrated 0-100% posterior probability across top-K shortlist via softmax
    max_lo = max(e["log_odds"] for e in top)
    exps = [math.exp(max(-30.0, min(0.0, e["log_odds"] - max_lo))) for e in top]
    denom = sum(exps) or 1.0

    # Normalize graph_norm cleanly onto [0, 1] relative to top score while preserving spread
    max_raw = max(e["raw_score"] for e in top)
    min_raw = min(e["raw_score"] for e in top)
    span = max(max_raw - min_raw, 1.0)

    results: list[dict[str, Any]] = []
    for e, exp_val in zip(top, exps):
        posterior = exp_val / denom
        graph_norm = 0.5 * (e["mica_norm"]) + 0.5 * max(0.0, (e["raw_score"] - min_raw) / span if len(top) > 1 else 1.0)
        if e == top[0] and len(top) == 1:
            graph_norm = 1.0
        results.append({
            "id": e["id"],
            "name": e["name"],
            "score": round(e["raw_score"], 4),
            "graph_norm": round(min(1.0, max(0.05, graph_norm)), 4),
            "mica_score": e["mica_score"],
            "bayesian_posterior": round(posterior, 4),
            "log_odds": e["log_odds"],
            "matched_hpo": e["matched_hpo"],
            "contradicted_hpo": e["contradicted_hpo"],
            "genes": e["genes"],
            "onset_buckets": e["onset_buckets"],
            "onset_compatible": e["onset_compatible"],
        })

    return results


def score_diseases_v1_flat(
    present_ids: list[str],
    absent_ids: list[str] | None = None,
    k: int = CANDIDATES_KEPT,
    store: OntologyKnowledgeStore | None = None,
) -> list[dict[str, Any]]:
    """
    V1 Flat Overlap + IC baseline (reproduces V1 scoring logic cleanly for ablation benchmarks).
    Walks IS_A* from query term to disease-annotated ancestors without frequency priors or MICA normalization.
    """
    if store is None:
        store = get_knowledge_store()
    absent_ids = absent_ids or []

    clean_present = [store.canonicalize_hpo(h) for h in present_ids if store.canonicalize_hpo(h) in store.hpo_names]
    clean_absent = [store.canonicalize_hpo(h) for h in absent_ids if store.canonicalize_hpo(h) in store.hpo_names]
    if not clean_present:
        return []

    disease_scores: dict[str, dict[str, Any]] = {}
    for q in clean_present:
        q_anc = store.ancestors.get(q, (q,))
        for anc in q_anc:
            anc_ic = store.ic.get(anc, 0.0)
            for did in store.ancestor_to_diseases.get(anc, ()):
                if anc not in store.disease_phenotypes.get(did, {}):
                    continue
                entry = disease_scores.setdefault(
                    did,
                    {"id": did, "name": store.disease_names.get(did, did), "per_q": {}, "genes": store.disease_genes.get(did, [])},
                )
                prev = entry["per_q"].get(q, -1.0)
                if anc_ic > prev:
                    entry["per_q"][q] = anc_ic

    if not disease_scores:
        return []

    total_present = max(len(clean_present), 1)
    rows: list[dict[str, Any]] = []
    for did, entry in disease_scores.items():
        matched = list(entry["per_q"].keys())
        raw = sum(entry["per_q"].values())
        coverage = len(matched) / total_present
        adj = raw * (1.0 + 0.05 * coverage + (0.01 if entry["genes"] else 0.0))

        # V1 flat contradiction check
        c_count = 0
        d_phenos = store.disease_phenotypes.get(did, {})
        for nid in clean_absent:
            if any(nid in store.ancestors.get(dh, ()) for dh in d_phenos):
                c_count += 1
        if c_count > 0:
            adj *= math.pow(CONTRADICTION_FACTOR, c_count)

        rows.append({
            "id": did,
            "name": entry["name"],
            "score": round(adj, 4),
            "matched_hpo": matched,
            "genes": entry["genes"],
        })

    rows.sort(key=lambda x: (x["score"], len(x["matched_hpo"]), len(x["genes"])), reverse=True)
    return rows[:k]
