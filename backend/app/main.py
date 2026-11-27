"""
FastAPI server for Odyssey-Dx V2 — Rare Disease Clinical Decision & GraphRAG Platform.

Endpoints:
  POST /v1/diagnose           Full multi-agent diagnostic pipeline
  POST /v1/diagnose/stream    Real-time SSE streaming pipeline
  POST /v1/clarify            Zero-LLM (<30ms) Bayesian + Shannon IG clarifier update
  GET  /v1/vignettes          Zero-login anonymized clinical vignettes
  POST /v1/phenopacket/parse  Import GA4GH Phenopacket v2 JSON
  POST /v1/phenopacket/export Export case to GA4GH Phenopacket v2 JSON
  GET  /v1/benchmarks         100-case Phenopackets benchmark metrics
  GET  /v1/cases/{thread_id}  Retrieve saved LangGraph case state
  GET  /v1/health             API, Neo4j, LLM, and KnowledgeStore status
"""

from __future__ import annotations

import json
import logging
import time
import uuid
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from neo4j import GraphDatabase

from app.agents.workflow import build_diagnostic_graph, get_llm, set_driver, set_llm
from app.config import (
    EVALS_DIR,
    NEO4J_PASSWORD,
    NEO4J_URI,
    NEO4J_USER,
)
from app.graph import get_knowledge_store, score_diseases_v2, select_next_best_questions
from app.schemas import (
    ClarifyRequest,
    ClarifyResponse,
    DiagnoseRequest,
    DiagnoseResponse,
    HealthResponse,
    NextStepsOut,
    PhenopacketExportRequest,
    PhenopacketImportRequest,
    PhenotypeOut,
    RankedDiseaseOut,
    export_phenopacket,
    parse_phenopacket,
)
from app.vignettes import CLINICAL_VIGNETTES

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)s | %(levelname)s | %(message)s",
)
logger = logging.getLogger(__name__)

_neo4j_driver = None
_diagnostic_graph = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _neo4j_driver, _diagnostic_graph

    # Warm OntologyKnowledgeStore on startup
    store = get_knowledge_store()
    logger.info(
        f"KnowledgeStore ready: {store.num_diseases:,} diseases, {len(store.hpo_names):,} HPO terms"
    )

    if NEO4J_PASSWORD:
        try:
            logger.info(f"Connecting to Neo4j at {NEO4J_URI}")
            _neo4j_driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
            _neo4j_driver.verify_connectivity()
            set_driver(_neo4j_driver)
        except Exception as exc:
            logger.warning(f"Neo4j unreachable (using local KnowledgeStore): {exc}")
            if _neo4j_driver:
                _neo4j_driver.close()
            _neo4j_driver = None
            set_driver(None)
    else:
        logger.info("NEO4J_PASSWORD not set — running with local OntologyKnowledgeStore")

    try:
        llm = get_llm()
        if llm:
            set_llm(llm)
    except Exception as exc:
        logger.warning(f"LLM init warning: {exc}")

    _diagnostic_graph = build_diagnostic_graph()
    logger.info("Odyssey-Dx V2 diagnostic graph ready")

    yield

    if _neo4j_driver:
        _neo4j_driver.close()


app = FastAPI(
    title="Odyssey-Dx V2 — Rare Disease Clinical Decision & GraphRAG Platform",
    description="Hierarchy-aware HPO MICA, Orphanet Bayesian LR, Shannon IG Clarifier, and Citation-Verified Multi-Agent Board",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _initial_graph_input(request: DiagnoseRequest) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "notes": request.notes,
        "patient_onset_bucket": (request.onset_filter or "").strip().lower(),
    }
    if request.phenotypes:
        payload["pre_grounded_phenotypes"] = [p.model_dump() for p in request.phenotypes]
    return payload


@app.post("/v1/diagnose", response_model=DiagnoseResponse)
def diagnose(request: DiagnoseRequest):
    if not _diagnostic_graph:
        raise HTTPException(status_code=503, detail="Diagnostic graph not initialized")

    thread_id = request.thread_id or str(uuid.uuid4())
    try:
        result = _diagnostic_graph.invoke(
            _initial_graph_input(request),
            config={"configurable": {"thread_id": thread_id}},
        )
    except Exception as exc:
        logger.error(f"Pipeline error: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Pipeline error: {exc}")

    phenotypes = [PhenotypeOut(**p) for p in result.get("phenotypes", [])]
    ranking = [RankedDiseaseOut(**r) for r in result.get("ranking", [])]
    ns = result.get("next_steps", {})
    next_steps = NextStepsOut(
        examine_next=ns.get("examine_next", []),
        still_unexplained=ns.get("still_unexplained", []),
        clarifying_questions=ns.get("clarifying_questions", result.get("clarifying_questions", [])),
        testing_roadmap=ns.get("testing_roadmap", {}),
        note=ns.get("note", "Decision support only."),
    )

    return DiagnoseResponse(
        phenotypes=phenotypes,
        ranking=ranking,
        next_steps=next_steps,
        thread_id=thread_id,
        clarifying_questions=result.get("clarifying_questions", []),
        opinions=result.get("opinions", []),
        objections=result.get("objections", []),
        citation_report=result.get("citation_report", {}),
        patient_onset_bucket=result.get("patient_onset_bucket", ""),
        rebuttal_triggered=result.get("round", 0) > 1,
    )


@app.post("/v1/diagnose/stream")
def diagnose_stream(request: DiagnoseRequest):
    if not _diagnostic_graph:
        raise HTTPException(status_code=503, detail="Diagnostic graph not initialized")

    thread_id = request.thread_id or str(uuid.uuid4())

    def event_generator():
        accumulated_opinions: list[dict[str, Any]] = []
        try:
            for event in _diagnostic_graph.stream(
                _initial_graph_input(request),
                config={"configurable": {"thread_id": thread_id}},
                stream_mode="updates",
            ):
                for node_name, node_output in event.items():
                    stage_name = "specialist" if node_name == "specialist_worker" else node_name
                    data: dict[str, Any] = {
                        "stage": stage_name,
                        "thread_id": thread_id,
                    }

                    if node_name == "extract":
                        data["phenotypes"] = node_output.get("phenotypes", [])
                        data["patient_onset_bucket"] = node_output.get("patient_onset_bucket", "")
                    elif node_name == "retrieve":
                        cands = node_output.get("candidates", [])
                        data["candidates"] = cands
                        data["candidates_count"] = len(cands)
                        data["clarifying_questions"] = node_output.get("clarifying_questions", [])
                    elif node_name == "specialist_worker":
                        new_ops = node_output.get("opinions", [])
                        accumulated_opinions.extend(new_ops)
                        data["opinions"] = accumulated_opinions
                        data["opinions_count"] = len(accumulated_opinions)
                    elif node_name == "reviewer":
                        data["objections"] = node_output.get("objections", [])
                        data["needs_revision"] = node_output.get("needs_revision", False)
                        data["round"] = node_output.get("round", 1)
                        data["divergence_detected"] = node_output.get("divergence_detected", False)
                        data["obligate_contradiction"] = node_output.get("obligate_contradiction", False)
                        data["citation_report"] = node_output.get("citation_report", {})
                    elif node_name == "cmo":
                        data["ranking"] = node_output.get("ranking", [])
                    elif node_name == "plan_next":
                        data["next_steps"] = node_output.get("next_steps", {})

                    yield f"data: {json.dumps(data)}\n\n"

            yield f"data: {json.dumps({'stage': 'complete', 'thread_id': thread_id})}\n\n"
        except Exception as exc:
            logger.error(f"Stream error: {exc}", exc_info=True)
            yield f"data: {json.dumps({'stage': 'error', 'detail': str(exc), 'thread_id': thread_id})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@app.post("/v1/clarify", response_model=ClarifyResponse)
def clarify(request: ClarifyRequest):
    """
    Zero-LLM (<30ms) Bayesian + Shannon Information Gain update endpoint.
    Recomputes candidate probabilities and Top-3 next best clarifying questions
    when the clinician clicks Yes / No / Skip in the Interactive Clarifier Sidebar.
    """
    t0 = time.perf_counter()
    store = get_knowledge_store()

    candidates = score_diseases_v2(
        present_ids=request.present_ids,
        absent_ids=request.absent_ids,
        onset_filter=request.onset_filter,
        k=request.top_k,
        store=store,
    )
    questions = select_next_best_questions(
        candidates=candidates,
        present_ids=request.present_ids,
        absent_ids=request.absent_ids,
        skipped_ids=request.skipped_ids,
        top_n=3,
        store=store,
    )
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return ClarifyResponse(
        candidates=candidates,
        clarifying_questions=questions,
        latency_ms=latency_ms,
        present_count=len(request.present_ids),
        absent_count=len(request.absent_ids),
    )


@app.get("/v1/vignettes")
def list_vignettes():
    """Return 4 zero-login anonymized clinical vignettes for 1-click evaluation."""
    return {"vignettes": CLINICAL_VIGNETTES}


@app.post("/v1/phenopacket/parse")
def parse_phenopacket_endpoint(request: PhenopacketImportRequest):
    """Import a GA4GH Phenopacket v2 JSON file into Odyssey-Dx structured findings."""
    try:
        parsed = parse_phenopacket(request.phenopacket)
        store = get_knowledge_store()
        # Enrich labels from local HPO ontology
        for p in parsed["phenotypes"]:
            cid = store.canonicalize_hpo(p["hpo_id"])
            p["hpo_id"] = cid
            if cid in store.hpo_names:
                p["hpo_label"] = store.hpo_names[cid]
        return parsed
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid Phenopacket JSON: {exc}")


@app.post("/v1/phenopacket/export")
def export_phenopacket_endpoint(request: PhenopacketExportRequest):
    """Export current findings and top candidate ranking to GA4GH Phenopacket v2 JSON."""
    return export_phenopacket(
        case_id=request.case_id,
        phenotypes=[p.model_dump() for p in request.phenotypes],
        ranking=request.ranking,
        onset_bucket=request.onset_bucket,
    )


@app.get("/v1/benchmarks")
def get_benchmarks():
    """Serve measured 100-case Phenopackets ablation results from evals/results.json."""
    results_path = EVALS_DIR / "results.json"
    dataset_count = len(list((EVALS_DIR / "dataset_100").glob("*.json"))) if (EVALS_DIR / "dataset_100").exists() else 0
    if results_path.exists():
        data = json.loads(results_path.read_text(encoding="utf-8"))
        data["dataset_cases"] = dataset_count
        return data
    return {
        "status": "not_run",
        "dataset_cases": dataset_count,
        "message": "Run `python evals/run_phenopackets_eval.py --cases evals/dataset_100` to generate benchmark results.",
    }


@app.get("/v1/cases/{thread_id}")
def get_case(thread_id: str):
    if not _diagnostic_graph:
        raise HTTPException(status_code=503, detail="Graph not initialized")
    try:
        state = _diagnostic_graph.get_state(config={"configurable": {"thread_id": thread_id}})
        if not state or not state.values:
            raise HTTPException(status_code=404, detail="Case not found")
        return state.values
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/v1/health", response_model=HealthResponse)
async def health():
    store = get_knowledge_store()
    resp = HealthResponse(
        api="ok",
        knowledge_store="ok",
        diseases_indexed=store.num_diseases,
        phenotypes_indexed=len(store.hpo_names),
    )

    if _neo4j_driver:
        try:
            _neo4j_driver.verify_connectivity()
            resp.neo4j = "ok"
        except Exception as exc:
            resp.neo4j = f"error: {exc}"
    else:
        resp.neo4j = "local-cache"

    try:
        resp.llm = "ok" if get_llm() else "deterministic-fallback"
    except Exception as exc:
        resp.llm = f"error: {exc}"

    return resp


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
