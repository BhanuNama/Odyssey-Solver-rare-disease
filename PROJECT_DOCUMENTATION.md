# Odyssey-Dx V2 — Comprehensive Technical & Clinical Documentation

> **Bayesian GraphRAG · Hierarchy-Aware HPO `MICA` · Active Shannon IG Clarifier · Citation-Verified Multi-Specialist Board**

---

## Table of Contents
1. [Executive Summary & Core Philosophy](#1-executive-summary--core-philosophy)
2. [System Architecture & Runtime Topology](#2-system-architecture--runtime-topology)
3. [Knowledge Graph & Ontology Store (`12,883` Diseases)](#3-knowledge-graph--ontology-store-12883-diseases)
4. [Algorithms 1–4: Mathematical Formulation](#4-algorithms-14-mathematical-formulation)
5. [Multi-Agent LangGraph Board & Guardrails](#5-multi-agent-langgraph-board--guardrails)
6. [FastAPI Backend & API Contracts](#6-fastapi-backend--api-contracts)
7. [Frontend Studio: 3-Zone Clinical Cockpit](#7-frontend-studio-3-zone-clinical-cockpit)
8. [100-Case GA4GH Phenopacket Benchmark](#8-100-case-ga4gh-phenopacket-benchmark)
9. [Deployment & Operations](#9-deployment--operations)
10. [Clinical Safety & Disclaimers](#10-clinical-safety--disclaimers)

---

## 1. Executive Summary & Core Philosophy

Standard medical chatbots suffer from hallucinated syndrome–gene associations, inability to reason over excluded (`absent`) phenotypes, and opaque black-box scoring. Odyssey-Dx V2 enforces a strict split between empirical biomedical math and structured multi-specialist reasoning:

1. **Empirical Ontology Truth (`65%` Composite Weight):** An in-memory `OntologyKnowledgeStore` backed by Neo4j computes hierarchy-aware **Resnik `MICA`** similarity, **Orphanet frequency Bayesian Likelihood Ratios**, and **Age-of-Onset priors**.
2. **Multidisciplinary Panel (`35%` Composite Weight):** Six domain specialists (`neurology`, `genetics`, `metabolic`, `musculoskeletal`, `cardiology`, `sensory`) critique the Top-10 candidates in parallel using structured Pydantic outputs.
3. **Deterministic Guardrails (`100%` Code-Enforced):** Python verifiers check every `HP:*`, `ORPHA:*`, `OMIM:*`, and NCBI `PMID:*` token, flag obligate contradictions ($P(f \mid D) \ge 0.80$ absent in patient), trigger at most `1` targeted rebuttal turn on specialist divergence, and emit a Cost-vs-Yield confirmatory lab plan.

---

## 2. System Architecture & Runtime Topology

```mermaid
flowchart TD
    User["Clinician (Clinical Note / Phenopacket v2 / Vignette)"] --> FE["React 19 Studio (Vite)"]
    FE -->|"POST /v1/diagnose/stream (SSE)"| API["FastAPI Server (app/main.py)"]
    FE -->|"POST /v1/clarify (< 30 ms)"| API

    API -->|"LangGraph StateGraph"| LG["workflow.py (MemorySaver)"]
    LG --> Store["OntologyKnowledgeStore + .ontology_cache_v2.pkl"]
    Store -.->|"Ingested via app.graph.ingest_ontology"| Neo["Neo4j Aura / Bolt"]
    LG --> LLM["6-Model Pool (Groq + NVIDIA NIM) with Deterministic Fallback"]
    LG --> NCBI["NCBI E-Utilities esummary (Cached PMID Verifier)"]
```

### Repository Structure

```text
Odyssey-Solver/
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI endpoints, CORS, lifespan & SSE stream
│   │   ├── config.py                   # Weights, frequency tiers, onset buckets & LLM pool config
│   │   ├── queries.py                  # Neo4j Cypher templates
│   │   ├── scoring.py                  # Disease ID matching helper
│   │   ├── vignettes.py                # 4 zero-login anonymized evaluation cases
│   │   ├── graph/
│   │   │   ├── knowledge_store.py      # hp.obo + phenotype.hpoa + Orphanet XML/gene parser & cache
│   │   │   ├── mica_bayes.py           # Alg 1 (Resnik MICA) + Alg 2 (Bayesian LR) + V1 baseline
│   │   │   ├── info_gain.py            # Alg 3 (Vectorized NumPy Shannon IG clarifier)
│   │   │   └── ingest_ontology.py      # Batched UNWIND Neo4j loader + Lucene/property indexes
│   │   ├── agents/
│   │   │   ├── workflow.py             # 6 parallel specialists, reviewer, CMO & plan_next nodes
│   │   │   ├── guardrails.py           # Contradiction, onset, divergence & 3-tier roadmap builders
│   │   │   └── citation_verifier.py    # Alg 4 deterministic HP/ORPHA/OMIM/PMID verifier
│   │   └── schemas/
│   │       ├── state.py                # LangGraph TypedDict state & Pydantic FastAPI models
│   │       └── phenopacket.py          # GA4GH Phenopacket v2 parser & exporter
│   ├── data/                           # hp.obo, phenotype.hpoa, en_product4/6/9 XMLs, pickle cache
│   ├── evals/                          # 100 GA4GH Phenopackets benchmark + results.json
│   ├── scripts/fetch_datasets.py       # Ontology downloader
│   └── tests/test_algorithms.py        # 6 deterministic algorithm & API integration tests
├── frontend/src/                       # Landing page, 3-zone Studio cockpit, Debate, Graph, Benchmarks
└── docs/                               # ARCHITECTURE.md & ALGORITHMS.md
```

---

## 3. Knowledge Graph & Ontology Store (`12,883` Diseases)

`OntologyKnowledgeStore` (`backend/app/graph/knowledge_store.py`) merges six biomedical sources into a unified in-memory index and optional Neo4j graph:

- **`hp.obo`**: `19,894` non-obsolete HPO terms, canonicalized `alt_id` mappings, synonym lists, transitive `IS_A*` ancestor sets, and Information Content $\text{IC}(t) = -\log(\text{count}(t) / N_{\text{diseases}})$.
- **`phenotype.hpoa` + `en_product4.xml`**: Maps diseases to HPO annotations with real clinical prevalence weights (*Obligate `0.99` -> Excluded `0.01`*).
- **`en_product9_ages.xml`**: Maps age-of-onset qualifiers into five clinical buckets (`congenital`, `infancy`, `childhood`, `adolescent`, `adult`).
- **`en_product6.xml` + `genes_to_disease.txt`**: Associates diseases with causative/related gene symbols for ranking cards, graph visualization, and benchmark matching.

Ingesting into Neo4j (`python -m app.graph.ingest_ontology`) writes `:Phenotype`, `:Disease`, and `:Gene` nodes alongside `:IS_A`, `:HAS_PHENOTYPE {freq_prob}`, `:CAUSED_BY`, and `:ASSOCIATED_WITH` edges plus full-text (`phenotype_names`) and property indexes.

---

## 4. Algorithms 1–4: Mathematical Formulation

1. **Resnik `MICA` Similarity (`mica_bayes.py`)**: Evaluates candidate diseases from informative ancestors ($\text{IC} \ge 0.8$) and scores each patient phenotype $q$ against the deepest shared ontology ancestor $\text{MICA}(q, D)$.
2. **Bayesian `LR+` / `LR-` & Onset Adjustment (`mica_bayes.py`)**: Updates prior log-odds $\ln(\pi / (1 - \pi))$ using present findings ($\text{LR}_+ = P(f \mid D) / P_{\text{bg}}(f)$), hierarchy-interpolated matches, explicitly negated findings ($\text{LR}_- = (1 - P(f \mid D)) / (1 - P_{\text{bg}}(f))$), and onset compatibility (`+0.65` / `-1.85`), then softmax-normalizes the Top-10 shortlist onto calibrated `0%–100%` posteriors.
3. **Shannon Information Gain (`info_gain.py`)**: Builds an $M \times K$ probability matrix $P(F_m \mid D_j)$ over Top-10 diseases and ranks unasked candidate features ($\text{IC} \ge 0.8$) by conditional entropy reduction $IG(F) = H(D) - \mathbb{E}_F[H(D \mid F)]$ in under `20 ms`.
4. **CMO Synthesis & Verification (`workflow.py`, `citation_verifier.py`)**: Combines graph evidence and panel consensus (`0.65 * graph_score + 0.35 * panel_scaled - 0.08 * major_objections`) after deterministic HPO/Disease/NCBI validation.

*(Full derivations live in [docs/ALGORITHMS.md](docs/ALGORITHMS.md).)*

---

## 5. Multi-Agent LangGraph Board & Guardrails

```mermaid
stateDiagram-v2
    [*] --> extract
    extract --> retrieve
    retrieve --> [*] : No candidates
    retrieve --> specialist_worker : Send fan-out (6 systems)
    specialist_worker --> reviewer : Deterministic checks + NCBI PMID audit
    reviewer --> specialist_worker : Divergence or obligate contradiction (round < 1)
    reviewer --> cmo : Verified consensus or max round reached
    cmo --> plan_next
    plan_next --> [*]
```

- **Failover LLM Pool (`workflow.py`)**: Rotates across Groq (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) and NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-bolt-e4b`, `minimaxai/minimax-m3.1-flash`) with rate-limit failover and full deterministic offline fallback.
- **Cost-vs-Yield Testing Roadmap (`guardrails.py`)**: Groups next actions into *Tier 1 Rapid Screening Labs*, *Tier 2 Targeted Gene Panel* (populated from ranked genes), and *Tier 3 Trio WES / WGS* plus differentiating physical signs and unexplained HPO findings.

---

## 6. FastAPI Backend & API Contracts

Key SSE stages emitted by `POST /v1/diagnose/stream`:
`extract` -> `retrieve` -> `specialist` (incremental across 6 workers) -> `reviewer` -> `cmo` -> `plan_next` -> `complete`.

`POST /v1/clarify` operates statelessly against `score_diseases_v2` and `select_next_best_questions` in `< 30 ms` for instant bedside Yes/No exploration.

---

## 7. Frontend Studio: 3-Zone Clinical Cockpit

The UI avoids visual overload by separating **intake** from **diagnostic triage**:

1. **Landing (`LandingPage.jsx`)**: Split editorial hero featuring an animated SVG DNA helix and interactive Bayesian posterior simulator, 4-algorithm bento summary, workflow steps, and FAQ.
2. **Intake Workspace (`CaseInput.jsx`)**: Centered composer when idle with 4 anonymized vignettes (`GET /v1/vignettes`), onset filter pills, and `.phenopacket.json` drag-and-drop upload (`POST /v1/phenopacket/parse`).
3. **3-Zone Active Cockpit (`App.jsx`)**:
   - **Left Evidence Rail (`280px`)**: `OnsetTimeline.jsx` vertical 5-stage alignment stepper + `PhenotypePanel.jsx` scrollable `HP:xxxxxxx` / `ABSENT` evidence list.
   - **Center Diagnostic Stage**: `RankingList.jsx` dark `.spotlight-hero` card for Rank `#1` (with animated SVG posterior ring) above collapsible `RankingCard.jsx` differential dossiers.
   - **Sticky Right Decision Rail (`355px`)**: `ClarifierPanel.jsx` interactive Shannon IG questions + `NextStepsPanel.jsx` tabbed Cost-vs-Yield lab roadmap (`T1 Labs` | `T2 Panel` | `T3 WES/WGS`).
4. **Specialist Debate, 3-Tier Graph & Benchmarks**: Dedicated tabs inspect specialist rationales & citation audits (`SpecialistDebate.jsx`), pan/zoom `Phenotypes -> Diseases -> Genes` topology (`GraphVisualization.jsx`), and 100-case recall metrics (`BenchmarkView.jsx`), with 1-click GA4GH `.phenopacket.json` export from the top bar.

---

## 8. 100-Case GA4GH Phenopacket Benchmark

Measured across `backend/evals/dataset_100/` (`100` published cases, matching Exact Disease ID OR Causative Gene against `12,883` diseases):

| Engine Variant | Top-1 | Top-3 | Top-5 | MRR | Latency | Verified Citations |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Direct Exact-Term Baseline | 43.0% | 53.0% | 57.0% | 0.488 | 7.70 ms | — |
| V1 Flat HPO Overlap (`IS_A*` IC Sum) | 16.0% | 24.0% | 31.0% | 0.213 | 176.54 ms | — |
| **Odyssey-Dx V2** | **57.0%** | **71.0%** | **74.0%** | **0.642** | **113.01 ms** | **100.0%** |

---

## 9. Deployment & Operations

- **Backend (`render.yaml` / `backend/Dockerfile`)**: Installs dependencies, runs `python scripts/fetch_datasets.py --build-cache` to download HPO + Orphanet files and pre-build `.ontology_cache_v2.pkl`, starts `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and health-checks `/v1/health`.
- **Frontend (`frontend/vercel.json`)**: Builds static Vite bundle (`npm run build` -> `dist/`), pointed to the deployed FastAPI URL via `VITE_API_BASE` (`Root Directory: frontend`).
- **Neo4j Cloud / Local**: Configure `NEO4J_URI`, `NEO4J_USER`/`NEO4J_USERNAME`, and `NEO4J_PASSWORD` in `backend/.env` and run `python -m app.graph.ingest_ontology`.

---

## 10. Clinical Safety & Disclaimers

Odyssey-Dx V2 is an investigational research and decision-support tool intended solely for educational exploration and algorithmic benchmarking. It must not be used for standalone clinical diagnosis or treatment decisions without licensed clinical genetics oversight and confirmatory molecular testing.
