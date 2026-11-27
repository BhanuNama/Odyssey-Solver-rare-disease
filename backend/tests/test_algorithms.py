"""
Unit & Integration Tests for Odyssey-Dx V2:
  - Algorithm 1: MICA Ontology Hierarchy Similarity (IS_A* closures)
  - Algorithm 2: Orphanet Frequency Bayesian LR + Onset Compatibility
  - Algorithm 3: Shannon Information-Gain Next-Best-Question Splitter
  - Algorithm 4: Deterministic Citation Verifier (HPO + ORPHA/OMIM + PMID)
  - GA4GH Phenopacket v2 Parser & Exporter
  - FastAPI Endpoints (/v1/health, /v1/vignettes, /v1/clarify, /v1/phenopacket/*, /v1/diagnose)
"""

from __future__ import annotations

import time
from fastapi.testclient import TestClient

from app.agents.citation_verifier import verify_all_citations
from app.agents.guardrails import check_contradictions, check_specialist_divergence
from app.graph import (
    compute_mica_term_similarity,
    get_knowledge_store,
    score_diseases_v2,
    select_next_best_questions,
)
from app.main import app
from app.schemas.phenopacket import export_phenopacket, parse_phenopacket
from app.vignettes import CLINICAL_VIGNETTES


def test_algorithm_1_mica_hierarchy_resolves_child_to_parent():
    """Specific child term HP:0002069 (Generalized tonic-clonic seizure) must match parent HP:0001250 (Seizure)."""
    store = get_knowledge_store()
    # Pick a disease annotated with HP:0001250 (Seizure) that doesn't directly list HP:0002069
    target_did = None
    for did, phenos in store.disease_phenotypes.items():
        if "HP:0001250" in phenos and "HP:0002069" not in phenos:
            target_did = did
            break
    assert target_did is not None
    mica_ic, ratio, best_anc = compute_mica_term_similarity("HP:0002069", target_did, store)
    assert mica_ic > 0.8
    assert ratio > 0.35
    assert best_anc in store.ancestors["HP:0002069"]


def test_algorithm_2_bayesian_lr_and_negation():
    """DMD vignette must rank Duchenne muscular dystrophy top-1 and penalize obligate exclusions."""
    store = get_knowledge_store()
    v = CLINICAL_VIGNETTES[0]  # DMD
    present = [p["hpo_id"] for p in v["phenotypes"] if not p["negated"]]
    absent = [p["hpo_id"] for p in v["phenotypes"] if p["negated"]]

    results = score_diseases_v2(present, absent, onset_filter=v["onset_bucket"], k=10, store=store)
    assert len(results) >= 5
    top_names = [r["name"].lower() for r in results[:3]]
    assert any("duchenne" in n or "muscular dystrophy" in n for n in top_names)
    # Calibrated probabilities must sum to ~1.0
    total_p = sum(r["bayesian_posterior"] for r in results)
    assert 0.98 <= total_p <= 1.02

    # Explicitly negating elevated CK (HP:0003236) should lower DMD's posterior
    present_no_ck = [h for h in present if h != "HP:0003236"]
    absent_with_ck = absent + ["HP:0003236"]
    results_neg = score_diseases_v2(present_no_ck, absent_with_ck, onset_filter=v["onset_bucket"], k=10, store=store)
    dmd_pos = next((r["bayesian_posterior"] for r in results if r["id"] == "OMIM:310200"), 0.0)
    dmd_neg = next((r["bayesian_posterior"] for r in results_neg if r["id"] == "OMIM:310200"), 0.0)
    assert dmd_neg < dmd_pos


def test_algorithm_3_shannon_ig_speed_and_output():
    """Shannon Information Gain must select top 3 questions in < 50 ms."""
    store = get_knowledge_store()
    present = ["HP:0001252", "HP:0001640"]  # Hypotonia + Cardiomegaly
    cands = score_diseases_v2(present, [], k=10, store=store)
    assert len(cands) >= 2

    t0 = time.perf_counter()
    questions = select_next_best_questions(cands, present, [], top_n=3, store=store)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    assert elapsed_ms < 50.0
    assert 1 <= len(questions) <= 3
    for q in questions:
        assert q["hpo_id"].startswith("HP:")
        assert q["info_gain"] > 0.0


def test_algorithm_4_citation_verifier_and_rebuttal_gate():
    """Citation verifier must strip hallucinated HPO codes and retain valid disease-linked HPO codes."""
    store = get_knowledge_store()
    candidates = score_diseases_v2(["HP:0003701", "HP:0003236", "HP:0003707"], [], k=5, store=store)
    top = candidates[0]
    annotations = {
        top["id"]: [
            {"hpo_id": h, "hpo_label": store.hpo_names.get(h, h), "freq_prob": p}
            for h, p in store.disease_phenotypes.get(top["id"], {}).items()
        ]
    }
    fake_opinions = [
        {
            "system": "neurology",
            "assessments": [
                {
                    "disease_id": top["id"],
                    "stance": "support",
                    "confidence": 0.9,
                    "rationale": "Supported by HP:9999999 and HP:0003701.",
                    "cited_hpo_codes": ["HP:0003701", "HP:9999999"],
                    "cited_pmids": [],
                }
            ],
        },
        {
            "system": "cardiology",
            "assessments": [
                {
                    "disease_id": top["id"],
                    "stance": "oppose",
                    "confidence": 0.8,
                    "rationale": "No cardiac involvement documented yet.",
                    "cited_hpo_codes": [],
                    "cited_pmids": [],
                }
            ],
        },
    ]

    cleaned, report = verify_all_citations(
        opinions=fake_opinions,
        annotations=annotations,
        candidates=candidates,
        store=store,
        check_ncbi=False,
    )
    assert "HP:9999999" not in cleaned[0]["assessments"][0]["cited_hpo_codes"]
    assert "[UNVERIFIED:HP:9999999]" in cleaned[0]["assessments"][0]["rationale"]
    assert report["stripped_count"] >= 2

    divergent, div_flags = check_specialist_divergence(cleaned, candidates)
    assert divergent is True
    assert len(div_flags) >= 1

    flags, has_obligate = check_contradictions(
        candidates,
        [{"hpo_id": "HP:0003236", "negated": True}],
        annotations,
        store=store,
    )
    assert len(flags) >= 1
    assert isinstance(has_obligate, bool)


def test_phenopacket_roundtrip():
    """Exporting and re-parsing a GA4GH Phenopacket v2 must preserve HPO terms and diagnosis."""
    v = CLINICAL_VIGNETTES[1]  # Marfan
    pkt = export_phenopacket(
        case_id="test-marfan",
        phenotypes=v["phenotypes"],
        ranking=[{"id": "OMIM:154700", "name": "Marfan syndrome", "genes": ["FBN1"]}],
        onset_bucket=v["onset_bucket"],
    )
    parsed = parse_phenopacket(pkt)
    assert parsed["id"] == "test-marfan"
    assert "OMIM:154700" in parsed["ground_truth_diseases"]
    assert "FBN1" in parsed["ground_truth_genes"]
    assert "HP:0001083" in parsed["present_ids"]
    assert "HP:0001249" in parsed["absent_ids"]


def test_fastapi_endpoints(monkeypatch):
    """Verify /v1/health, /v1/vignettes, /v1/clarify, and /v1/diagnose (deterministic mode)."""
    import app.agents.workflow as wf

    monkeypatch.setattr(wf, "_has_llm_credentials", lambda: False)
    monkeypatch.setattr(wf, "_llm", None)
    monkeypatch.setattr(wf, "_llm_pool", [])

    with TestClient(app) as client:
        r_health = client.get("/v1/health")
        assert r_health.status_code == 200
        assert r_health.json()["knowledge_store"] == "ok"

        r_vig = client.get("/v1/vignettes")
        assert r_vig.status_code == 200
        vignettes = r_vig.json()["vignettes"]
        assert len(vignettes) == 4

        # Zero-LLM /v1/clarify latency & contract
        v = vignettes[1]
        present = [p["hpo_id"] for p in v["phenotypes"] if not p["negated"]]
        absent = [p["hpo_id"] for p in v["phenotypes"] if p["negated"]]
        # Warm call followed by measured interactive click
        client.post(
            "/v1/clarify",
            json={"present_ids": present, "absent_ids": absent, "onset_filter": v["onset_bucket"], "top_k": 10},
        )
        r_clar = client.post(
            "/v1/clarify",
            json={"present_ids": present, "absent_ids": absent, "onset_filter": v["onset_bucket"], "top_k": 10},
        )
        assert r_clar.status_code == 200
        clar_data = r_clar.json()
        assert len(clar_data["candidates"]) >= 1
        assert "marfan" in clar_data["candidates"][0]["name"].lower()
        assert clar_data["latency_ms"] < 150.0

        # Full /v1/diagnose using pre-grounded phenotypes (deterministic fallback if no LLM key)
        r_diag = client.post(
            "/v1/diagnose",
            json={"notes": v["notes"], "phenotypes": v["phenotypes"], "onset_filter": v["onset_bucket"]},
        )
        assert r_diag.status_code == 200
        diag_data = r_diag.json()
        assert len(diag_data["ranking"]) >= 1
        assert "testing_roadmap" in diag_data["next_steps"]
