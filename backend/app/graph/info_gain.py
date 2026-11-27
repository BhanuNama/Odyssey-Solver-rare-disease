"""
Algorithm 3: Shannon Information-Gain "Next Best Question" Splitter.

Across the Top-10 candidate diseases D_1 ... D_10 returned by Algorithm 2,
computes conditional entropy reduction for every unasked phenotype F in < 20 ms
using vectorized NumPy operations (zero LLM calls).

  IG(F) = H(D) - [ P(F=1) * H(D | F=1) + P(F=0) * H(D | F=0) ]
"""

from __future__ import annotations

from typing import Any

import numpy as np

from app.graph.knowledge_store import OntologyKnowledgeStore, get_knowledge_store


def _binary_entropy(probs: np.ndarray) -> float:
    """Shannon entropy H(D) in bits for a 1D probability vector."""
    p = probs[probs > 1e-12]
    return float(-np.sum(p * np.log2(p)))


def select_next_best_questions(
    candidates: list[dict[str, Any]],
    present_ids: list[str],
    absent_ids: list[str] | None = None,
    skipped_ids: list[str] | None = None,
    top_n: int = 3,
    store: OntologyKnowledgeStore | None = None,
) -> list[dict[str, Any]]:
    """
    Rank unasked candidate phenotypes by expected Shannon Information Gain IG(F)
    across the Top-10 candidate diseases.

    Returns up to `top_n` clarifying question dicts:
      - hpo_id: str
      - hpo_label: str
      - question: str
      - info_gain: float (bits)
      - p_present: float
      - splits_diseases: list[str] (diseases where P(F|D) >= 0.45 vs < 0.45)
    """
    if not candidates or len(candidates) < 2:
        return []

    if store is None:
        store = get_knowledge_store()

    top_cands = candidates[:10]
    k = len(top_cands)

    # Extract normalized candidate posterior distribution P(D)
    raw_probs = np.array(
        [max(float(c.get("bayesian_posterior", 0.0)), 1e-6) for c in top_cands],
        dtype=np.float64,
    )
    p_d = raw_probs / np.sum(raw_probs)
    h_d = _binary_entropy(p_d)

    # Exclude all already-known phenotypes, their ancestors, and skipped terms
    excluded: set[str] = set()
    for hid in present_ids:
        cid = store.canonicalize_hpo(hid)
        excluded.add(cid)
        excluded.update(store.ancestors.get(cid, ()))
    for hid in (absent_ids or []):
        cid = store.canonicalize_hpo(hid)
        excluded.add(cid)
    for hid in (skipped_ids or []):
        excluded.add(store.canonicalize_hpo(hid))

    # Collect candidate unasked phenotypes from the top-10 diseases
    # Exclude overly abstract root terms (IC < 0.8) so questions are clinically actionable
    candidate_features: set[str] = set()
    for c in top_cands:
        did = c["id"]
        for hid in store.disease_phenotypes.get(did, ()):
            if hid not in excluded and store.ic.get(hid, 0.0) >= 0.8:
                candidate_features.add(hid)

    if not candidate_features:
        return []

    feat_list = list(candidate_features)
    m = len(feat_list)

    # Build M x K probability matrix P(F_m | D_i)
    # Default background probability when a disease doesn't annotate F_m is 0.02
    p_f_given_d = np.full((m, k), 0.02, dtype=np.float64)
    for j, c in enumerate(top_cands):
        d_phenos = store.disease_phenotypes.get(c["id"], {})
        d_anc = store.disease_ancestors.get(c["id"], ())
        for i, fid in enumerate(feat_list):
            if fid in d_phenos:
                p_f_given_d[i, j] = max(0.01, min(0.99, d_phenos[fid]))
            elif fid in d_anc:
                p_f_given_d[i, j] = 0.45

    # Vectorized conditional entropy reduction across all M features at once
    # joint_pos[i, j] = P(D_j) * P(F_i=1 | D_j)
    joint_pos = p_f_given_d * p_d[None, :]
    joint_neg = (1.0 - p_f_given_d) * p_d[None, :]

    p_f1 = np.clip(np.sum(joint_pos, axis=1), 1e-9, 1.0 - 1e-9)
    p_f0 = 1.0 - p_f1

    post_d_f1 = joint_pos / p_f1[:, None]
    post_d_f0 = joint_neg / p_f0[:, None]

    # H(D | F=1) and H(D | F=0)
    with np.errstate(divide="ignore", invalid="ignore"):
        log_f1 = np.where(post_d_f1 > 1e-12, np.log2(np.maximum(post_d_f1, 1e-12)), 0.0)
        log_f0 = np.where(post_d_f0 > 1e-12, np.log2(np.maximum(post_d_f0, 1e-12)), 0.0)

    h_d_f1 = -np.sum(post_d_f1 * log_f1, axis=1)
    h_d_f0 = -np.sum(post_d_f0 * log_f0, axis=1)

    ig = h_d - (p_f1 * h_d_f1 + p_f0 * h_d_f0)

    # Bonus for cleanly separating Rank #1 from Rank #2
    if k >= 2:
        sep_bonus = 0.15 * np.abs(p_f_given_d[:, 0] - p_f_given_d[:, 1])
        rank_score = ig + sep_bonus
    else:
        rank_score = ig

    top_indices = np.argsort(-rank_score)

    questions: list[dict[str, Any]] = []
    for idx in top_indices:
        if len(questions) >= top_n:
            break
        gain = float(ig[idx])
        if gain <= 1e-4:
            continue
        fid = feat_list[int(idx)]
        label = store.hpo_names.get(fid, fid)
        high_diseases = [
            top_cands[j]["name"]
            for j in range(min(3, k))
            if p_f_given_d[int(idx), j] >= 0.45
        ]
        questions.append({
            "hpo_id": fid,
            "hpo_label": label,
            "question": f"Confirm presence of {label}?",
            "info_gain": round(gain, 4),
            "p_present": round(float(p_f1[int(idx)]), 3),
            "splits_diseases": high_diseases,
        })

    return questions
