
"""
LangGraph V2 Orchestration Workflow for Odyssey-Dx.

Pipeline:
  extract -> retrieve -> [if no candidates -> END]
                      -> 6 parallel specialists (via LangGraph Send)
                      -> reviewer (Red-Team Critic + Citation Verifier + Divergence Gate)
                         -> [if (divergence or obligate_contradiction) and round < 1 -> rebuttal (6 specialists)]
                         -> cmo -> plan_next -> END
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
from collections import defaultdict
from typing import Any, Literal

from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import MemorySaver
from langgraph.types import Send
from langgraph.graph import END, StateGraph
from neo4j import Driver

from app.agents.citation_verifier import verify_all_citations
from app.agents.guardrails import (
    check_contradictions,
    check_onset_mismatches,
    check_specialist_divergence,
    check_unexplained,
    generate_next_steps,
)
from app.config import (
    CANDIDATES_KEPT,
    FULLTEXT_CUTOFF,
    GRAPH_WEIGHT,
    LLM_FALLBACK_MODELS,
    LLM_MODEL,
    MAJOR_PENALTY,
    MAX_REBUTTAL_ROUNDS,
    PANEL_WEIGHT,
    RANKING_SIZE,
    SPECIALIST_SYSTEMS,
)
from app.graph import get_knowledge_store, score_diseases_v2, select_next_best_questions
from app.queries import ANNOTATION_QUERY, HPO_LOOKUP_QUERY
from app.schemas import (
    DiagnosticState,
    ExtractedPhenotypes,
    Review,
    SpecialistOpinion,
    normalize_onset_text,
)
from app.scoring import matches_disease

logger = logging.getLogger(__name__)

_driver: Driver | None = None
_llm: Any = None
_llm_pool: list[Any] = []


def set_driver(driver: Driver | None) -> None:
    global _driver
    _driver = driver


def set_llm(llm: Any) -> None:
    global _llm, _llm_pool
    _llm = llm
    if llm is not None and not _llm_pool:
        _llm_pool = [llm]


def get_driver() -> Driver | None:
    return _driver


def _has_llm_credentials() -> bool:
    return bool(
        os.getenv("GROQ_API_KEY")
        or os.getenv("NVIDIA_API_KEY")
        or os.getenv("OPENAI_API_KEY")
        or os.getenv("ANTHROPIC_API_KEY")
    )


def _init_model_instance(model_str: str) -> Any | None:
    try:
        if model_str.startswith("nim:"):
            nv_key = os.getenv("NVIDIA_API_KEY")
            if not nv_key:
                return None
            return init_chat_model(
                f"openai:{model_str[4:]}",
                temperature=0,
                max_tokens=1400,
                max_retries=0,
                timeout=15,
                base_url="https://integrate.api.nvidia.com/v1",
                api_key=nv_key,
            )

        # Groq enforces 1,000 OTPM / 8,000 TPM on free tier; OpenRouter needs higher max_tokens.
        max_tok = 700 if model_str.startswith("groq:") else 1200
        kwargs: dict[str, Any] = {
            "temperature": 0,
            "max_tokens": max_tok,
            "max_retries": 0,
            "timeout": 12,
        }
        if "gpt-oss" in model_str:
            kwargs["reasoning_effort"] = "low"
        if model_str.startswith("groq:") and not os.getenv("GROQ_API_KEY"):
            return None
        if model_str.startswith("openai:") and not os.getenv("OPENAI_API_KEY"):
            return None
        if model_str.startswith("anthropic:") and not os.getenv("ANTHROPIC_API_KEY"):
            return None
        base_url = os.getenv("OPENAI_API_BASE") or os.getenv("OPENAI_BASE_URL")
        if base_url and model_str.startswith("openai:"):
            kwargs["base_url"] = base_url
        return init_chat_model(model_str, **kwargs)
    except Exception as exc:
        logger.warning(f"Failed initializing model '{model_str}': {exc}")
        return None


def get_llm_pool() -> list[Any]:
    """Initialize and return the ordered pool of available free/fallback LLMs."""
    global _llm, _llm_pool
    if _llm_pool:
        return _llm_pool
    if not _has_llm_credentials():
        return []
    model_names = list(dict.fromkeys([LLM_MODEL, *LLM_FALLBACK_MODELS]))
    pool: list[Any] = []
    for name in model_names:
        inst = _init_model_instance(name)
        if inst is not None:
            pool.append(inst)
    _llm_pool = pool
    if pool and _llm is None:
        _llm = pool[0]
    return _llm_pool


def get_llm() -> Any:
    pool = get_llm_pool()
    return pool[0] if pool else None


def get_llm_for_slot(slot_idx: int) -> Any:
    """Round-robin across available independent TPM buckets for parallel specialists."""
    pool = get_llm_pool()
    if not pool:
        return None
    return pool[slot_idx % len(pool)]


def _safe_structured_call(llm: Any, schema: type, prompt: str, max_retries: int = 3) -> Any:
    # Compact schema representation cuts prompt token spend by ~40%
    schema_json = json.dumps(schema.model_json_schema(), separators=(",", ":"))
    full_prompt = (
        f"{prompt}\n\n"
        "Return ONLY valid JSON matching this schema:\n"
        f"{schema_json}"
    )

    pool = get_llm_pool()
    candidates = [llm] + [m for m in pool if m is not llm] if llm is not None else pool
    if not candidates:
        raise RuntimeError("No LLM configured")

    last_exc: Exception | None = None
    for idx in range(max(max_retries, len(candidates))):
        model_inst = candidates[idx % len(candidates)]
        try:
            response = model_inst.invoke(full_prompt)
            content = response.content if hasattr(response, "content") else str(response)
            if isinstance(content, list):
                content = "\n".join(
                    item.get("text", str(item)) if isinstance(item, dict) else str(item)
                    for item in content
                )
            elif not isinstance(content, str):
                content = str(content)

            clean = re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL).strip()
            if clean.startswith("```json"):
                clean = clean[7:]
            elif clean.startswith("```"):
                clean = clean[3:]
            if clean.endswith("```"):
                clean = clean[:-3]
            clean = clean.strip()

            match = re.search(r"\{.*\}", clean, re.DOTALL)
            raw_json = match.group(0) if match else clean
            parsed = json.loads(raw_json)
            return schema.model_validate(parsed)
        except Exception as exc:
            last_exc = exc
            err_str = str(exc)
            if "429" in err_str or "Rate limit" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                logger.warning("LLM rate limit hit; failing over to next model in pool...")
                if idx >= len(candidates) - 1:
                    time.sleep(2.0)
                continue
            time.sleep(0.3)
    raise RuntimeError(f"Failed structured LLM call across model pool: {last_exc}")


# ═══════════════════════════════════════════════════════════════════
# NODE 1: EXTRACT & GROUND
# ═══════════════════════════════════════════════════════════════════

EXTRACTION_PROMPT = """You are a clinical phenotyping expert. Extract every clinical finding or symptom from the notes.
For each finding:
- text: concise clinical phrase suitable for HPO lookup
- negated: true if explicitly absent (e.g. 'no seizures', 'normal echocardiogram')
- onset: age or stage if mentioned (e.g. 'age 3', 'infancy')
- system: neurology, metabolic, genetics, cardiology, musculoskeletal, sensory, or other
Also set patient_onset_bucket to one of: congenital, infancy, childhood, adolescent, adult, or "" if unknown.

Clinical notes:
{notes}
"""


def _heuristic_extract_phenotypes(notes: str) -> list[dict[str, Any]]:
    """Deterministic fallback when LLM credentials are unavailable."""
    store = get_knowledge_store()
    chunks = [c.strip() for c in re.split(r"[.;,\n]+", notes) if len(c.strip()) >= 3]
    grounded: list[dict[str, Any]] = []
    seen: set[str] = set()
    for chunk in chunks:
        low = chunk.lower()
        negated = any(low.startswith(p) or f" {p} " in f" {low} " for p in ("no ", "without ", "denies ", "absent ", "normal "))
        clean_chunk = re.sub(r"\b(no|without|denies|absent|normal|history of|progressive|markedly|elevated)\b", " ", low)
        clean_chunk = " ".join(clean_chunk.split())
        hits = store.search_hpo(clean_chunk or chunk, limit=1)
        if hits and hits[0]["score"] >= 1.5:
            hid = hits[0]["id"]
            if hid not in seen:
                seen.add(hid)
                grounded.append({
                    "text": chunk,
                    "hpo_id": hid,
                    "hpo_label": hits[0]["label"],
                    "negated": negated,
                    "onset": "",
                    "onset_bucket": normalize_onset_text(chunk),
                    "system": "other",
                })
    return grounded


def extract_node(state: DiagnosticState) -> dict[str, Any]:
    """Extract clinical findings or accept pre-grounded HPO phenotypes."""
    store = get_knowledge_store()
    pre = state.get("pre_grounded_phenotypes") or []
    onset_bucket = state.get("patient_onset_bucket") or ""

    if pre:
        grounded: list[dict[str, Any]] = []
        for p in pre:
            cid = store.canonicalize_hpo(p.get("hpo_id", ""))
            if not cid or cid not in store.hpo_names:
                continue
            ob = p.get("onset_bucket") or normalize_onset_text(p.get("onset", ""))
            if ob and not onset_bucket:
                onset_bucket = ob
            grounded.append({
                "text": p.get("text") or store.hpo_names[cid],
                "hpo_id": cid,
                "hpo_label": store.hpo_names[cid],
                "negated": bool(p.get("negated", False)),
                "onset": p.get("onset", ""),
                "onset_bucket": ob,
                "system": p.get("system", "genetics"),
            })
        return {"phenotypes": grounded, "patient_onset_bucket": onset_bucket}

    notes = state.get("notes", "")
    if not onset_bucket:
        onset_bucket = normalize_onset_text(notes)

    llm = get_llm()
    driver = get_driver()

    if llm is None:
        return {
            "phenotypes": _heuristic_extract_phenotypes(notes),
            "patient_onset_bucket": onset_bucket,
        }

    try:
        extracted: ExtractedPhenotypes = _safe_structured_call(
            llm, ExtractedPhenotypes, EXTRACTION_PROMPT.format(notes=notes)
        )
        if extracted.patient_onset_bucket and not onset_bucket:
            onset_bucket = normalize_onset_text(extracted.patient_onset_bucket)

        grounded = []
        seen_ids: set[str] = set()
        for finding in extracted.findings:
            clean_phrase = re.sub(r"[\+\-\&\|\!\(\)\{\}\[\]\^\"~*\?:\/\\><\=]", " ", finding.text)
            clean_phrase = " ".join(clean_phrase.split()).strip()
            if not clean_phrase:
                continue

            best: dict[str, Any] | None = None
            if driver is not None:
                try:
                    with driver.session() as session:
                        res = session.run(HPO_LOOKUP_QUERY, q=clean_phrase, cutoff=FULLTEXT_CUTOFF).data()
                        if res:
                            best = res[0]
                except Exception:
                    best = None

            if best is None:
                hits = store.search_hpo(clean_phrase, limit=1)
                if hits:
                    best = hits[0]

            if best:
                cid = store.canonicalize_hpo(best["id"])
                if cid in seen_ids:
                    continue
                seen_ids.add(cid)
                ob = normalize_onset_text(finding.onset) or onset_bucket
                grounded.append({
                    "text": finding.text,
                    "hpo_id": cid,
                    "hpo_label": store.hpo_names.get(cid, best["label"]),
                    "negated": finding.negated,
                    "onset": finding.onset,
                    "onset_bucket": ob,
                    "system": finding.system,
                })
        return {"phenotypes": grounded, "patient_onset_bucket": onset_bucket}
    except Exception as exc:
        logger.warning(f"LLM extraction failed ({exc}), using deterministic HPO matcher")
        return {
            "phenotypes": _heuristic_extract_phenotypes(notes),
            "patient_onset_bucket": onset_bucket,
        }


# ═══════════════════════════════════════════════════════════════════
# NODE 2: RETRIEVE (Algorithms 1, 2 & 3)
# ═══════════════════════════════════════════════════════════════════

def retrieve_node(state: DiagnosticState) -> dict[str, Any]:
    """Run MICA + Bayesian LR scoring (Alg 1 & 2) + Shannon IG splitter (Alg 3)."""
    store = get_knowledge_store()
    phenotypes = state.get("phenotypes", [])
    onset_bucket = state.get("patient_onset_bucket") or ""

    present_ids = [p["hpo_id"] for p in phenotypes if not p.get("negated", False)]
    absent_ids = [p["hpo_id"] for p in phenotypes if p.get("negated", False)]

    if not present_ids:
        return {"candidates": [], "clarifying_questions": [], "annotations": {}}

    candidates = score_diseases_v2(
        present_ids=present_ids,
        absent_ids=absent_ids,
        onset_filter=onset_bucket or None,
        k=CANDIDATES_KEPT,
        store=store,
    )
    if not candidates:
        return {"candidates": [], "clarifying_questions": [], "annotations": {}}

    clarifying = select_next_best_questions(
        candidates=candidates,
        present_ids=present_ids,
        absent_ids=absent_ids,
        top_n=3,
        store=store,
    )

    annotations: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for c in candidates:
        did = c["id"]
        for hid, prob in store.disease_phenotypes.get(did, {}).items():
            annotations[did].append({
                "hpo_id": hid,
                "hpo_label": store.hpo_names.get(hid, hid),
                "freq_prob": prob,
            })

    return {
        "candidates": candidates,
        "clarifying_questions": clarifying,
        "annotations": dict(annotations),
    }


# ═══════════════════════════════════════════════════════════════════
# NODE 3: 6 PARALLEL SPECIALISTS (via LangGraph Send)
# ═══════════════════════════════════════════════════════════════════

SINGLE_SPECIALIST_PROMPT = """You are the {system_title} Specialist on a multidisciplinary Rare Disease Board.
{rebuttal_instruction}

PATIENT FINDINGS:
{findings_text}

TOP CANDIDATE DISEASES:
{candidates_text}

{objections_text}

Assess EACH candidate above from the {system_title} clinical perspective:
- disease_id: EXACT ID in parentheses (e.g., ORPHA:506 or OMIM:310200)
- stance: support, oppose, or neutral
- confidence: 0.1 to 1.0 calibrated certainty
- rationale: concise 1-2 sentence clinical reasoning citing relevant HPO or literature evidence
- cited_hpo_codes: list of HPO codes from the patient/disease supporting your stance
- cited_pmids: optional list of real PubMed IDs (only if you are certain they exist; never guess PMIDs)
"""


def route_after_retrieve(state: DiagnosticState):
    candidates = state.get("candidates", [])
    if not candidates:
        return END
    return [
        Send("specialist_worker", {**state, "_target_system": sys_name})
        for sys_name in SPECIALIST_SYSTEMS
    ]


def _deterministic_specialist_opinion(
    system_name: str,
    phenotypes: list[dict[str, Any]],
    candidates: list[dict[str, Any]],
    store: Any,
) -> dict[str, Any]:
    """Evidence-grounded fallback assessment when LLM is unavailable."""
    sys_hpos = {
        p["hpo_id"]: p
        for p in phenotypes
        if not p.get("negated") and (p.get("system") == system_name or system_name == "genetics")
    }
    assessments = []
    for c in candidates[:5]:
        did = c["id"]
        matched = set(c.get("matched_hpo", []))
        overlap = [hid for hid in sys_hpos if hid in matched]
        contradicted = c.get("contradicted_hpo") or []
        post = float(c.get("bayesian_posterior", 0.0))

        if contradicted and not overlap:
            stance = "oppose"
            conf = 0.72
            rationale = f"Contradicted by absent finding(s) {', '.join(contradicted)} with weak {system_name} alignment."
        elif overlap or (system_name == "genetics" and post >= 0.20):
            stance = "support"
            conf = round(min(0.95, 0.55 + 0.35 * c.get("graph_norm", 0.5)), 2)
            cited_names = ", ".join(store.hpo_names.get(h, h) for h in overlap[:3]) or "core syndrome profile"
            rationale = f"{system_name.capitalize()} alignment supported by {cited_names} (posterior {post*100:.1f}%)."
        else:
            stance = "neutral"
            conf = 0.50
            rationale = f"Insufficient specific {system_name} discriminators to strongly confirm or exclude {c['name']}."

        assessments.append({
            "disease_id": did,
            "stance": stance,
            "confidence": conf,
            "rationale": rationale,
            "cited_hpo_codes": overlap[:4],
            "cited_pmids": [],
        })

    return {"system": system_name, "assessments": assessments}


def specialist_worker_node(state: dict[str, Any]) -> dict[str, Any]:
    """Single specialist worker invoked in parallel across 6 clinical domains."""
    store = get_knowledge_store()
    system_name = state.get("_target_system", "genetics")
    phenotypes = state.get("phenotypes", [])
    candidates = state.get("candidates", [])[:5]
    prior_objections = state.get("objections", [])
    current_round = state.get("round", 0)
    slot_idx = SPECIALIST_SYSTEMS.index(system_name) if system_name in SPECIALIST_SYSTEMS else 0
    llm = get_llm_for_slot(slot_idx)

    if llm is None:
        return {"opinions": [_deterministic_specialist_opinion(system_name, phenotypes, candidates, store)]}

    findings_lines = [
        f"  [{'ABSENT' if p.get('negated') else 'PRESENT'}] {p.get('hpo_label')} ({p.get('hpo_id')})"
        + (f" (onset: {p['onset']})" if p.get("onset") else "")
        + f" — {p.get('system', 'other')}"
        for p in phenotypes
    ]
    candidates_lines = [
        f"{i}. {c['name']} ({c['id']}) — post:{c.get('bayesian_posterior', 0)*100:.0f}%, "
        f"genes:[{','.join(c.get('genes', [])[:3]) or '-'}], "
        f"matched:[{','.join(c.get('matched_hpo', [])[:4])}]"
        for i, c in enumerate(candidates, 1)
    ]

    objections_text = ""
    rebuttal_instruction = ""
    if current_round > 0 and prior_objections:
        rebuttal_instruction = (
            "REBUTTAL TURN: Address the Red-Team objections and inter-specialist divergence below directly."
        )
        objections_text = "RED-TEAM OBJECTIONS TO REBUT:\n" + "\n".join(
            f"  - [{o.get('severity', 'major')}] {o.get('disease_id', '')}: {o.get('reason', '')}"
            for o in prior_objections[:8]
        )

    prompt = SINGLE_SPECIALIST_PROMPT.format(
        system_title=system_name.capitalize(),
        rebuttal_instruction=rebuttal_instruction,
        findings_text="\n".join(findings_lines),
        candidates_text="\n".join(candidates_lines),
        objections_text=objections_text,
    )

    try:
        opinion: SpecialistOpinion = _safe_structured_call(llm, SpecialistOpinion, prompt)
        return {
            "opinions": [{
                "system": system_name,
                "assessments": [a.model_dump() for a in opinion.assessments],
            }]
        }
    except Exception as exc:
        logger.warning(f"Specialist {system_name} LLM failed ({exc}); using deterministic fallback")
        return {"opinions": [_deterministic_specialist_opinion(system_name, phenotypes, candidates, store)]}


# ═══════════════════════════════════════════════════════════════════
# NODE 4: REVIEWER (Red-Team Critic + Verifier + Divergence Gate)
# ═══════════════════════════════════════════════════════════════════

REVIEWER_PROMPT = """You are the Red-Team Clinical Critic auditing a rare disease diagnostic board.

PATIENT FINDINGS:
{findings_text}

CANDIDATE OPINIONS:
{assessment_summary}

DETERMINISTIC FLAGS:
{code_flags}

Audit for obligate contradictions, onset mismatches, premature consensus, or unsupported claims.
Set needs_revision=true ONLY if a targeted rebuttal round can resolve a major conflict.
"""


def reviewer_node(state: DiagnosticState) -> dict[str, Any]:
    store = get_knowledge_store()
    driver = get_driver()
    phenotypes = state.get("phenotypes", [])
    candidates = state.get("candidates", [])
    annotations = state.get("annotations", {})
    opinions = state.get("opinions", [])
    patient_onset_bucket = state.get("patient_onset_bucket") or ""
    current_round = state.get("round", 0)

    # Keep latest opinion per specialty (so rebuttal updates replace prior round cleanly)
    latest_by_sys: dict[str, dict[str, Any]] = {}
    for op in opinions:
        latest_by_sys[op.get("system", "other")] = op
    active_opinions = list(latest_by_sys.values())

    # Algorithm 4B: Deterministic citation verification (HPO + ORPHA/OMIM + NCBI PMID)
    verified_opinions, citation_report = verify_all_citations(
        opinions=active_opinions,
        annotations=annotations,
        candidates=candidates,
        store=store,
        driver=driver,
        check_ncbi=True,
    )

    # Deterministic Red-Team checks
    contradiction_flags, has_obligate = check_contradictions(candidates, phenotypes, annotations, store=store)
    onset_flags = check_onset_mismatches(candidates, patient_onset_bucket)
    unexplained_flags = check_unexplained(candidates, phenotypes)
    divergence_detected, div_flags = check_specialist_divergence(verified_opinions, candidates)

    code_flags = contradiction_flags + onset_flags + unexplained_flags + div_flags

    llm_objections: list[dict[str, Any]] = []
    llm_wants_revision = False
    llm = get_llm()

    if llm is not None and current_round == 0:
        findings_text = "\n".join(
            f"[{'ABSENT' if p.get('negated') else 'PRESENT'}] {p.get('hpo_label')} ({p.get('hpo_id')})"
            for p in phenotypes
        )
        assessment_lines = []
        for c in candidates[:5]:
            did = c["id"]
            assessment_lines.append(f"\n--- {c['name']} ({did}) | posterior={c.get('bayesian_posterior', 0)*100:.1f}% ---")
            for op in verified_opinions:
                for a in op.get("assessments", []):
                    if matches_disease(a.get("disease_id", ""), did, c["name"]):
                        assessment_lines.append(
                            f"  [{op['system']}] {a['stance']} ({a['confidence']}) — {a['rationale']}"
                        )
        code_flags_text = "\n".join(
            f"  [{f['severity']}] {f['disease_id']}: {f['reason']}" for f in code_flags
        ) or "  None"
        try:
            review: Review = _safe_structured_call(
                llm,
                Review,
                REVIEWER_PROMPT.format(
                    findings_text=findings_text,
                    assessment_summary="\n".join(assessment_lines),
                    code_flags=code_flags_text,
                ),
            )
            llm_objections = [o.model_dump() for o in review.objections]
            llm_wants_revision = bool(review.needs_revision)
        except Exception as exc:
            logger.warning(f"Red-Team LLM failed ({exc}); continuing with deterministic flags")

    all_objections = code_flags + llm_objections
    next_round = current_round + 1

    # Divergence Rebuttal Gate: run at most 1 targeted rebuttal turn
    needs_revision = (
        current_round < MAX_REBUTTAL_ROUNDS
        and (divergence_detected or has_obligate or llm_wants_revision)
    )

    return {
        "objections": all_objections,
        "divergence_detected": divergence_detected,
        "obligate_contradiction": has_obligate,
        "citation_report": citation_report,
        "needs_revision": needs_revision,
        "round": next_round,
    }


def route_after_reviewer(state: DiagnosticState):
    if state.get("needs_revision", False) and state.get("round", 0) <= MAX_REBUTTAL_ROUNDS:
        logger.info("Divergence / Obligate Contradiction Gate triggered -> 1 targeted rebuttal turn")
        return [
            Send("specialist_worker", {**state, "_target_system": sys_name})
            for sys_name in SPECIALIST_SYSTEMS
        ]
    return "cmo"


# ═══════════════════════════════════════════════════════════════════
# NODE 5: CMO (Calibrated Synthesis)
# ═══════════════════════════════════════════════════════════════════

def cmo_node(state: DiagnosticState) -> dict[str, Any]:
    candidates = state.get("candidates", [])
    raw_opinions = state.get("opinions", [])
    objections = state.get("objections", [])
    citation_report = state.get("citation_report", {})

    # Deduplicate to latest opinion per specialist system
    latest_by_sys: dict[str, dict[str, Any]] = {}
    for op in raw_opinions:
        latest_by_sys[op.get("system", "other")] = op
    opinions = list(latest_by_sys.values())

    stance_sign = {"support": 1.0, "neutral": 0.0, "oppose": -1.0}
    ranking: list[dict[str, Any]] = []

    verified_by_disease: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for vc in citation_report.get("verified_citations", []):
        verified_by_disease[vc.get("disease_id", "")].append(vc)

    for c in candidates:
        did = c["id"]
        dname = c.get("name", "")
        values = []
        specialist_notes = []

        for op in opinions:
            sys_name = op.get("system", "unknown")
            for a in op.get("assessments", []):
                if matches_disease(a.get("disease_id", ""), did, dname):
                    sign = stance_sign.get(str(a.get("stance", "neutral")).lower(), 0.0)
                    conf = float(a.get("confidence", 0.5))
                    values.append(sign * conf)
                    if a.get("rationale"):
                        specialist_notes.append(f"[{sys_name}] ({a.get('stance', 'neutral')}) {a['rationale']}")

        panel_consensus = sum(values) / len(values) if values else 0.0
        panel_scaled = (panel_consensus + 1.0) / 2.0

        d_objs = [o for o in objections if matches_disease(o.get("disease_id", ""), did, dname)]
        major_count = sum(1 for o in d_objs if o.get("severity") == "major")

        # Blend Bayesian/MICA graph score with specialist consensus
        graph_score = 0.55 * float(c.get("graph_norm", 0.0)) + 0.45 * float(c.get("bayesian_posterior", 0.0))
        final_score = round(
            GRAPH_WEIGHT * graph_score + PANEL_WEIGHT * panel_scaled - MAJOR_PENALTY * major_count,
            4,
        )

        ranking.append({
            "id": did,
            "name": dname,
            "genes": c.get("genes", []),
            "final_score": final_score,
            "graph_norm": c.get("graph_norm", 0.0),
            "mica_score": c.get("mica_score", 0.0),
            "bayesian_posterior": c.get("bayesian_posterior", 0.0),
            "panel_consensus": round(panel_consensus, 4),
            "matched_hpo": c.get("matched_hpo", []),
            "contradicted_hpo": c.get("contradicted_hpo", []),
            "onset_buckets": c.get("onset_buckets", []),
            "onset_compatible": c.get("onset_compatible", True),
            "open_objections": [o.get("reason", "") for o in d_objs],
            "specialist_notes": specialist_notes,
            "verified_citations": verified_by_disease.get(did, []),
        })

    ranking.sort(key=lambda x: x["final_score"], reverse=True)
    return {"ranking": ranking[:RANKING_SIZE]}


# ═══════════════════════════════════════════════════════════════════
# NODE 6: PLAN NEXT STEPS
# ═══════════════════════════════════════════════════════════════════

def plan_next_node(state: DiagnosticState) -> dict[str, Any]:
    ranking = state.get("ranking", [])
    annotations = state.get("annotations", {})
    phenotypes = state.get("phenotypes", [])
    clarifying = state.get("clarifying_questions", [])
    onset_bucket = state.get("patient_onset_bucket") or ""

    next_steps = generate_next_steps(
        ranking=ranking,
        annotations=annotations,
        phenotypes=phenotypes,
        clarifying_questions=clarifying,
        patient_onset_bucket=onset_bucket,
    )
    return {"next_steps": next_steps}


# ═══════════════════════════════════════════════════════════════════
# GRAPH BUILDER
# ═══════════════════════════════════════════════════════════════════

def build_diagnostic_graph():
    workflow = StateGraph(DiagnosticState)
    workflow.add_node("extract", extract_node)
    workflow.add_node("retrieve", retrieve_node)
    workflow.add_node("specialist_worker", specialist_worker_node)
    workflow.add_node("reviewer", reviewer_node)
    workflow.add_node("cmo", cmo_node)
    workflow.add_node("plan_next", plan_next_node)

    workflow.set_entry_point("extract")
    workflow.add_edge("extract", "retrieve")
    workflow.add_conditional_edges("retrieve", route_after_retrieve)
    workflow.add_edge("specialist_worker", "reviewer")
    workflow.add_conditional_edges("reviewer", route_after_reviewer)
    workflow.add_edge("cmo", "plan_next")
    workflow.add_edge("plan_next", END)

    return workflow.compile(checkpointer=MemorySaver())
