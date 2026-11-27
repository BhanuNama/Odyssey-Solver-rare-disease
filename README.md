# Odyssey-Dx V2 — Bayesian GraphRAG & Multi-Agent Rare Disease Studio

> **Hierarchy-Aware HPO `MICA` Matching · Orphanet Frequency Bayesian Inference · Active Shannon IG Clarifier · Citation-Verified 6-Specialist LangGraph Board**

Odyssey-Dx V2 is an investigational rare-disease clinical decision support platform. Rather than prompting an unconstrained LLM on raw text, it grounds patient findings and GA4GH `.phenopacket.json` records onto a **Neo4j Knowledge Graph & Cached Ontology Store** (`12,883` rare diseases, `19,894` HPO terms), ranks hypotheses using **Resnik `MICA` + Orphanet frequency Bayesian Likelihood Ratios**, surfaces `< 30 ms` **Shannon Information-Gain** clarifying exams, and runs a **6-specialist LangGraph board** audited deterministically before Chief Medical Officer synthesis.

> **Advisory Notice:** Odyssey-Dx V2 is a research and educational decision-support prototype, not a cleared clinical diagnostic device.

---

## System Flow at a Glance

```mermaid
flowchart LR
    A["Clinical Note or Phenopacket v2"] --> B["Phenotype & Onset Extractor"]
    B --> C["Ontology Store / Neo4j"]
    C --> D["Alg 1 & 2: Resnik MICA + Bayesian LR"]
    D --> E["Alg 3: Shannon IG Top-3 Clarifier"]
    D --> F["6 Parallel Specialists (LangGraph Send)"]
    F --> G["Alg 4: Red-Team + NCBI Citation Verifier"]
    G -->|"Divergence or Obligate Contradiction (max 1 turn)"| F
    G -->|"Verified Consensus"| H["CMO Composite Ranker & 3-Tier Lab Roadmap"]
    H --> I["3-Zone Clinical Studio UI (SSE Stream)"]
    E -->|"Yes / No / Skip (< 30 ms)"| I
```

---

## Core Capabilities

- **Hierarchy-Aware HPO `MICA` Matching (`backend/app/graph/mica_bayes.py`):** Resolves parent-child granularity mismatches over transitive `IS_A*` closures using Resnik Information Content similarity.
- **Frequency-Weighted Bayesian Posteriors (`backend/app/graph/mica_bayes.py`):** Applies real Orphanet prevalence tiers (*Obligate `0.99`, Very Frequent `0.89`, Frequent `0.55`, Occasional `0.17`, Very Rare `0.04`, Excluded `0.01`*) and age-of-onset likelihood priors (`+0.65` match / `-1.85` mismatch) to produce calibrated `0%–100%` posteriors.
- **Zero-LLM Active Clarifier (`backend/app/graph/info_gain.py`):** Ranks unasked candidate phenotypes by vectorized NumPy Shannon Information Gain across the Top-10 candidates via `POST /v1/clarify`.
- **Citation-Locked Multi-Agent Board (`backend/app/agents/workflow.py`, `citation_verifier.py`, `guardrails.py`):** Runs 6 parallel specialists (`neurology`, `genetics`, `metabolic`, `musculoskeletal`, `cardiology`, `sensory`) with a divergence/contradiction rebuttal gate (`<= 1` round), deterministic `HP:` / `ORPHA:` / `OMIM:` / NCBI `PMID:` verification, and 3-tier confirmatory lab planning.
- **3-Zone Clinical Cockpit (`frontend/src/`):** Focused idle intake (`4` clinical vignettes + `.phenopacket.json` import) transitioning on submit into a 3-zone diagnostic cockpit (Evidence/Onset Left Rail · Rank `#1` Spotlight & Dossiers Center · Sticky Shannon IG Clarifier & Cost-vs-Yield Lab Roadmap Right Rail), alongside Specialist Debate, Interactive 3-Tier Knowledge Graph, and Benchmark Telemetry views.

---

## Measured Benchmark (`100` Published GA4GH Phenopackets)

Reproducible ablation harness comparing engines across `100` published cases (`backend/evals/dataset_100/`, matching **Exact Disease ID OR Causative Gene**):

```bash
cd backend
python -m evals.run_phenopackets_eval --cases evals/dataset_100
```

| Engine Variant | Top-1 Recall | Top-3 Recall | Top-5 Recall | MRR | Avg Latency | Verified Citations |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Direct Exact-Term Baseline (No `IS_A*` / No Priors) | 43.0% | 53.0% | 57.0% | 0.488 | 7.70 ms | — |
| V1 Flat HPO Overlap (`IS_A*` IC Sum) | 16.0% | 24.0% | 31.0% | 0.213 | 176.54 ms | — |
| **Odyssey-Dx V2 (`MICA` + Bayesian `LR` + Onset + Verifier)** | **57.0%** | **71.0%** | **74.0%** | **0.642** | **113.01 ms** | **100.0% (`0` fabricated IDs)** |

---

## API Endpoints (`backend/app/main.py`)

| Method & Path | Purpose |
| :--- | :--- |
| `POST /v1/diagnose` | Synchronous end-to-end LangGraph diagnostic run |
| `POST /v1/diagnose/stream` | Real-time SSE stream (`extract`, `retrieve`, `specialist`, `reviewer`, `cmo`, `plan_next`, `complete`) |
| `POST /v1/clarify` | Zero-LLM `< 30 ms` Bayesian posterior & Top-3 Shannon IG question update |
| `GET /v1/vignettes` | `4` zero-login anonymized clinical evaluation vignettes |
| `POST /v1/phenopacket/parse` | Import GA4GH Phenopacket v2 JSON and canonicalize HPO IDs |
| `POST /v1/phenopacket/export` | Export patient findings and Top-5 ranking to GA4GH Phenopacket v2 JSON |
| `GET /v1/benchmarks` | Serve measured 100-case ablation metrics (`backend/evals/results.json`) |
| `GET /v1/cases/{thread_id}` | Inspect saved in-memory LangGraph thread state |
| `GET /v1/health` | API, KnowledgeStore counts, Neo4j connectivity, and LLM pool status |

---

## Quickstart

### 1. Configure Environment
Copy `backend/.env.example` to `backend/.env`:
```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password
LLM_MODEL=groq:openai/gpt-oss-120b
GROQ_API_KEY=your_groq_key
NVIDIA_API_KEY=nvapi-your_nvidia_nim_key_here
NCBI_EMAIL=your_email@example.com
```
*(Odyssey-Dx V2 automatically falls back to deterministic local `OntologyKnowledgeStore` + rule-based inference if Neo4j or LLM keys are omitted.)*

### 2. Datasets, Neo4j Ingestion & Backend Tests
```bash
cd backend
python scripts/fetch_datasets.py          # Download HPO + Orphanet + gene files into backend/data/
python -m app.graph.ingest_ontology       # Optional: populate Neo4j nodes, IS_A edges & indexes
pytest -v tests/test_algorithms.py        # Run unit & API verification suite (6/6 tests)
uvicorn app.main:app --reload --port 8000 # Start FastAPI SSE backend
```

### 3. Frontend Studio
```bash
cd frontend
npm install
npm run dev       # Vite HMR workbench on http://localhost:5173
npm run lint      # Oxlint verification
npm run build     # Production Vite bundle
```

---

## Repository Map & Further Reading

- **[System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** — Detailed LangGraph topology, Neo4j graph schema, Clarifier sequence diagram, and Studio 3-zone layout.
- **[Mathematical Algorithms (`docs/ALGORITHMS.md`)](docs/ALGORITHMS.md)** — Exact equations, parameters, and flow diagrams for `MICA`, `Bayesian LR`, `Shannon IG`, and `Citation Verification`.
- **[Complete Technical Reference (`PROJECT_DOCUMENTATION.md`)](PROJECT_DOCUMENTATION.md)** — Full module inventory, schema specification, LLM pool resilience, clinical case walkthrough, and Render/Vercel deployment guide.
- **[Frontend Studio Guide (`frontend/README.md`)](frontend/README.md)** — React 19 UI structure, CSS paper/telemetry system, and SSE state hook (`useAnalysis`).
