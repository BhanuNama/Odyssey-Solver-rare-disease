# Odyssey-Dx V2 — Bayesian GraphRAG & Multi-Agent Rare Disease Clinical Decision Support

> **Hierarchy-Aware HPO `MICA` Matching · Orphanet Frequency Bayesian Inference · Sub-30 ms Shannon Information-Gain Clarifier · Citation-Locked 6-Specialist LangGraph Board**

Odyssey-Dx V2 is an investigational rare genetic disease clinical decision support platform built to shorten diagnostic odysseys across complex, multi-system phenotypes. Instead of feeding raw clinical notes into an unconstrained LLM chatbot, Odyssey-Dx anchors unstructured EHR text and GA4GH `.phenopacket.json` records onto a **Neo4j Knowledge Graph & Cached Biomedical Ontology Store** (`12,883` rare diseases and `19,894` non-obsolete Human Phenotype Ontology terms), computes calibrated **Resnik `MICA` + Orphanet Frequency Bayesian Likelihood Ratios**, updates probabilities live with **vectorized Shannon Information Gain** clarifying questions, and orchestrates an **adversarially audited 6-specialist LangGraph board** whose `HP:*`, `ORPHA:*`, `OMIM:*`, and `PMID:*` citations are verified deterministically.

> **Clinical Advisory Disclaimer:** Odyssey-Dx V2 is a research, benchmarking, and educational decision-support prototype. It is **not** a cleared clinical diagnostic device and must not be used for standalone medical diagnosis or treatment decisions.

---

## Table of Contents

1. [Why Odyssey-Dx V2 (Core Philosophy)](#-why-odyssey-dx-v2-core-philosophy)
2. [System Architecture & Graph Schema](#-system-architecture--graph-schema)
3. [Algorithms 1–4 Deep Dive](#-algorithms-14-deep-dive)
4. [Multi-Agent LangGraph Board & LLM Failover Pool](#-multi-agent-langgraph-board--llm-failover-pool)
5. [Real-Time `< 30 ms` Active Clarifier Loop](#-real-time--30-ms-active-clarifier-loop)
6. [100-Case GA4GH Phenopacket Benchmark](#-100-case-ga4gh-phenopacket-benchmark)
7. [FastAPI Backend & SSE API Reference](#-fastapi-backend--sse-api-reference)
8. [Frontend Workbench: Landing & 3-Zone Clinical Studio](#-frontend-workbench-landing--3-zone-clinical-studio)
9. [Zero-Login Vignettes & GA4GH Phenopacket v2](#-zero-login-vignettes--ga4gh-phenopacket-v2)
10. [Repository Structure](#-repository-structure)
11. [Local Setup, Neo4j Ingestion & Testing](#-local-setup-neo4j-ingestion--testing)
12. [Cloud & Docker Deployment](#-cloud--docker-deployment)

---

## Why Odyssey-Dx V2 (Core Philosophy)

Standard LLM diagnostic prompts fail on rare diseases for three structural reasons: they **hallucinate gene–syndrome links and PMIDs**, they struggle with **negative / ruled-out findings** (`"no seizures"`), and they treat all HPO symptoms as equally informative regardless of hierarchy depth or prevalence.

Odyssey-Dx V2 solves this by decoupling mathematical retrieval from clinical reasoning:

| Layer | Responsibility | Composite Weight |
| :--- | :--- | :---: |
| **1. Empirical Ontology & Graph Layer** | Grounds clinical signs to canonical `HP:000xxxx` codes, traverses `IS_A*` ancestry via Resnik `MICA`, applies Orphanet prevalence `LR+` / `LR-`, and scores age-of-onset fit. | **`65%`** (`0.55 * graph_norm + 0.45 * bayesian_posterior`) |
| **2. Multidisciplinary Specialist Panel** | Six parallel system specialists (`neurology`, `genetics`, `metabolic`, `musculoskeletal`, `cardiology`, `sensory`) deliberate over the Top-10 shortlist. | **`35%`** (mean signed stance $\times$ confidence) |
| **3. Deterministic Python Guardrails** | Audits obligate contradictions ($P(f \mid D) \ge 0.80$ absent in patient), triggers at most `1` targeted rebuttal turn on divergence, strips unverified `HP:` / `ORPHA:` / `OMIM:` / `PMID:` tokens, and subtracts `0.08` per major objection. | **Enforced post-hoc** (`0` hallucinated IDs) |

---

## System Architecture & Graph Schema

### End-to-End Pipeline Flow

```mermaid
flowchart TD
    Input["Clinical Notes / GA4GH Phenopacket v2 / Age-of-Onset Filter"] --> Extract["extract_node: Phenotype Grounding, Negation & Onset"]
    Extract --> Store["OntologyKnowledgeStore (12,883 Diseases · 19,894 HPO Terms) + Neo4j"]
    Store --> Retrieve["retrieve_node: Alg 1 Resnik MICA + Alg 2 Bayesian LR"]
    Retrieve --> IG["Alg 3: Shannon IG Top-3 Clarifying Questions"]
    Retrieve --> HasCands{"Candidates > 0?"}
    HasCands -->|"No"| Stop["Return Empty Differential"]
    HasCands -->|"Yes (Top-10 Shortlist)"| Fanout["LangGraph Send Fan-Out"]

    subgraph Panel ["Parallel 6-Specialist Board"]
        Fanout --> S1["neurology"]
        Fanout --> S2["genetics"]
        Fanout --> S3["metabolic"]
        Fanout --> S4["musculoskeletal"]
        Fanout --> S5["cardiology"]
        Fanout --> S6["sensory"]
    end

    Panel --> Review["reviewer_node: Red-Team + Guardrails + NCBI Citation Verifier"]
    Review --> Gate{"Divergence or Obligate Contradiction AND round < 1?"}
    Gate -->|"Yes (Max 1 Rebuttal)"| Fanout
    Gate -->|"No"| CMO["cmo_node: Calibrated Composite Ranking (Top-5)"]
    CMO --> Plan["plan_next_node: Tier 1 Labs · Tier 2 Panel · Tier 3 WES/WGS"]
    Plan --> UI["3-Zone Clinical Cockpit (FastAPI SSE -> React 19 UI)"]
    IG -.-> UI
```

### Neo4j Knowledge Graph & Ontology Sources

`OntologyKnowledgeStore` (`backend/app/graph/knowledge_store.py`) compiles six primary biomedical files into a cached `.ontology_cache_v2.pkl` binary snapshot and syncs cleanly to Neo4j via `python -m app.graph.ingest_ontology`:

- **`hp.obo`**: `19,894` non-obsolete HPO nodes, `alt_id` canonicalization, synonyms, transitive `IS_A*` parent closures, and Resnik Information Content `ic`.
- **`phenotype.hpoa` + `en_product4.xml`**: Disease–phenotype edges weighted by Orphanet frequency tiers.
- **`en_product9_ages.xml`**: Normalized age-of-onset windows (`congenital`, `infancy`, `childhood`, `adolescent`, `adult`).
- **`en_product6.xml` + `genes_to_disease.txt`**: Causative and associated HGNC genes linked across `12,883` rare diseases.

```mermaid
erDiagram
    DISEASE {
        string id "ORPHA / OMIM Disease ID"
        string name "Canonical Disease Name"
        list onset_buckets "Age-of-Onset Priors"
    }
    PHENOTYPE {
        string id "HP:0000000"
        string name "HPO Preferred Label"
        string synonyms "Pipe-delimited Synonyms"
        float ic "Resnik Information Content"
    }
    GENE {
        string symbol "HGNC Gene Symbol"
    }

    DISEASE ||--o{ PHENOTYPE : "HAS_PHENOTYPE (freq_prob)"
    PHENOTYPE }o--o{ PHENOTYPE : "IS_A (Ontology Hierarchy)"
    DISEASE }o--o{ GENE : "CAUSED_BY / ASSOCIATED_WITH"
```

---

## Algorithms 1–4 Deep Dive

> Detailed mathematical derivations live in **[`docs/ALGORITHMS.md`](docs/ALGORITHMS.md)**.

### Algorithm 1 — Resnik `MICA` Hierarchy Similarity (`mica_bayes.py`)
Clinical descriptions rarely align at the exact same HPO granularity (e.g., `"Generalized tonic-clonic seizure"` in a chart vs. `"Seizure"` in Orphanet). Using transitive ancestor closures $\text{anc}(q)$ and corpus Information Content $\text{IC}(t) = -\log(\text{count}(t) / N_{\text{diseases}})$:
- Candidate diseases are first pooled via an inverted ancestor index restricted to informative ancestors ($\text{IC} \ge 0.8$, relaxing to $\ge 0.05$ if empty) so broad root nodes never dilute precision.
- Each query term $q$ resolves its Most Informative Common Ancestor $\text{MICA}(q, D) = \arg\max_{a \in \text{anc}(q) \cap D_{\text{anc}}} \text{IC}(a)$, rewarding semantic proximity proportionally to $\min(1.0,\; \text{IC}(\text{MICA}) / \text{IC}(q))$.

### Algorithm 2 — Orphanet Frequency Bayesian Likelihood Ratios (`mica_bayes.py`, `config.py`)
Starting from a uniform rare-disease prior $\pi = 1 / N_{\text{diseases}}$, log-odds are updated by both present (`LR+`) and excluded (`LR-`) evidence using real Orphanet prevalence tiers:

| Qualifier / HPO ID | Frequency Tier | $P(f \mid D)$ |
| :--- | :--- | :---: |
| `HP:0040280` | Obligate | `0.99` |
| `HP:0040281` | Very Frequent | `0.89` |
| `HP:0040282` | Frequent | `0.55` |
| `HP:0040283` | Occasional | `0.17` |
| `HP:0040284` | Very Rare | `0.04` |
| `HP:0040285` | Excluded | `0.01` |

- **Direct Hits**: $\text{LR}_+ = \text{clip}(P(q \mid D) / P_{\text{bg}}(q),\; 0.2,\; 80.0)$.
- **Hierarchy MICA Hits** ($\text{ratio} \ge 0.30$ & $\text{IC} \ge 0.8$): interpolates effective frequency between ancestor frequency and background prior ($\text{LR}_+ \in [0.5, 40.0]$).
- **Negated Findings**: When an excluded patient term (or descendant with $P > 0.05$) belongs to $D$, $\text{LR}_- = \text{clip}((1 - P(n \mid D)) / \max(1 - P_{\text{bg}}(n),\; 0.05),\; 0.01,\; 1.0)$ actively demotes contradicted disorders.
- **Age-of-Onset Adjustment**: Adds `+0.65` log-odds on window compatibility and `-1.85` on mismatch (`en_product9_ages.xml`).
- **Calibrated Posteriors**: Softmax-normalizes Top-`10` log-odds into `0%–100%` `bayesian_posterior` scores.

### Algorithm 3 — Vectorized Shannon Information-Gain Clarifier (`info_gain.py`)
Given Top-`10` candidate posterior distribution $P(D)$ and base entropy $H(D)$:

$$IG(F) = H(D) - \Big[ P(F=1)\,H(D \mid F=1) + P(F=0)\,H(D \mid F=0) \Big]$$

A single NumPy matrix pass evaluates every unasked phenotype ($\text{IC} \ge 0.8$, excluding already-known findings, their ancestors, and skipped terms) in `< 20 ms` with **zero LLM calls** and returns the Top-`3` discriminating clinical checks.

### Algorithm 4 — Red-Team Divergence Gate, Citation Verifier & CMO Synthesis
- **Divergence Rebuttal Gate (`guardrails.py`, `workflow.py`)**: Checks whether specialists split sharply on Rank `#1` or `#2` or whether a top candidate lacks an obligate finding ($P \ge 0.80$). Allows at most **`1` targeted rebuttal turn** (`MAX_REBUTTAL_ROUNDS = 1`).
- **Deterministic Citation Verifier (`citation_verifier.py`)**: Verifies every `HP:\d{7}`, `ORPHA:\d+`, `OMIM:\d+`, and `PMID:\d+` (via cached batch queries to NCBI E-Utilities `esummary.fcgi`), stripping fabricated IDs before final output.
- **CMO Composite Formula (`cmo_node`)**:

$$\text{final\_score} = 0.65 \cdot (0.55 \cdot \text{graph\_norm} + 0.45 \cdot \text{bayesian\_posterior}) + 0.35 \cdot \frac{\text{panel\_consensus} + 1}{2} - 0.08 \cdot N_{\text{major\_objections}}$$

---

## Multi-Agent LangGraph Board & LLM Failover Pool

Implemented in [`backend/app/agents/workflow.py`](backend/app/agents/workflow.py):

- **Parallel Dispatch**: Uses LangGraph `Send` fan-out across 6 independent specialist nodes (`neurology`, `genetics`, `metabolic`, `musculoskeletal`, `cardiology`, `sensory`) with Pydantic structured outputs (`ExtractedPhenotypes`, `SpecialistOpinion`, `Review`).
- **Free Multi-Provider Failover Pool (`config.py`)**: Rotates seamlessly across primary + fallback models if rate-limited (`LLM_MODEL` + `LLM_FALLBACK_MODELS`):
  1. `groq:openai/gpt-oss-120b`
  2. `nim:nvidia/nemotron-3.5-super-vl-120b-a12b`
  3. `groq:qwen/qwen3.8-27b`
  4. `nim:nvidia/nemotron-3.5-bolt-e4b`
  5. `groq:openai/gpt-oss-20b`
  6. `nim:minimaxai/minimax-m3.1-flash`
- **Deterministic Fallback Mode**: If no LLM keys are set or external providers time out, `extract_node`, `specialist_worker_node`, and `reviewer_node` fall back automatically to deterministic ontology lexical grounding and evidence-weighted scoring.

---

## Real-Time `< 30 ms` Active Clarifier Loop

When a clinician marks a suggested finding **Present**, **Absent**, or **Skip** in the UI's right rail, `POST /v1/clarify` skips the LLM completely and re-scores the differential instantaneously:

```mermaid
sequenceDiagram
    participant UI as "ClarifierPanel (React)"
    participant Hook as "useAnalysis Hook"
    participant API as "POST /v1/clarify"
    participant Core as "mica_bayes + info_gain"

    UI->>Hook: Click Present / Absent / Skip
    Hook->>API: present_ids, absent_ids, skipped_ids, onset_filter
    API->>Core: score_diseases_v2(...)
    Core-->>API: Re-ranked Top-10 bayesian_posterior & matched_hpo
    API->>Core: select_next_best_questions(...)
    Core-->>API: Top-3 Next Best Questions (IG in bits)
    API-->>Hook: ClarifyResponse (latency_ms < 30 ms)
    Hook-->>UI: Update Rank #1 Ring, Dossiers & 3-Tier Graph Live
```

---

## 100-Case GA4GH Phenopacket Benchmark

Measured reproducibly via `backend/evals/run_phenopackets_eval.py` across **`100` published GA4GH Phenopackets** (`backend/evals/dataset_100/`), matching **Exact Disease ID OR Causative Gene** against `12,883` indexed diseases and `19,894` HPO terms:

```bash
cd backend
python -m evals.run_phenopackets_eval --cases evals/dataset_100
```

| Engine Variant | Top-1 Recall | Top-3 Recall | Top-5 Recall | MRR | Avg Latency | Verified Citations |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Direct Exact-Term Baseline (No `IS_A*` / No Priors) | 43.0% | 53.0% | 57.0% | 0.488 | 7.70 ms | — |
| V1 Flat HPO Overlap (`IS_A*` IC Sum) | 16.0% | 24.0% | 31.0% | 0.213 | 176.54 ms | — |
| **Odyssey-Dx V2 (`MICA` + Bayesian `LR` + Onset + Verifier)** | **57.0%** | **71.0%** | **74.0%** | **0.642** | **113.01 ms** | **100.0% (`0` fabricated IDs)** |

*(Results stored in [`backend/evals/results.json`](backend/evals/results.json) and rendered visually inside the Studio's **Benchmarks** view.)*

---

## FastAPI Backend & SSE API Reference

All routes are defined in [`backend/app/main.py`](backend/app/main.py):

| Method & Endpoint | Request / Behavior | Response / Purpose |
| :--- | :--- | :--- |
| `POST /v1/diagnose` | `DiagnoseRequest` (`notes`, optional `phenotypes`, `onset_filter`, `thread_id`) | Full synchronous `DiagnoseResponse` (`phenotypes`, `ranking`, `next_steps`, `clarifying_questions`, `opinions`, `objections`, `citation_report`) |
| `POST /v1/diagnose/stream` | `DiagnoseRequest` | `text/event-stream` emitting `extract`, `retrieve`, incremental `specialist`, `reviewer`, `cmo`, `plan_next`, `complete` |
| `POST /v1/clarify` | `ClarifyRequest` (`present_ids`, `absent_ids`, `skipped_ids`, `onset_filter`, `top_k`) | `ClarifyResponse` (`candidates`, Top-3 `clarifying_questions`, `latency_ms`) |
| `GET /v1/vignettes` | — | Returns 4 pre-grounded anonymized vignettes + clinical notes |
| `POST /v1/phenopacket/parse` | `PhenopacketImportRequest` (`phenopacket` JSON) | Extracts findings, onset bucket, excluded flags & canonical HPO labels |
| `POST /v1/phenopacket/export` | `PhenopacketExportRequest` | Downloads valid GA4GH Phenopacket v2 JSON with interpretations |
| `GET /v1/benchmarks` | — | Serves `backend/evals/results.json` telemetry |
| `GET /v1/cases/{thread_id}` | `thread_id` | Retrieves LangGraph `MemorySaver` thread checkpoint |
| `GET /v1/health` | — | Reports API status, indexed diseases/HPO terms, Neo4j state (`ok` / `local-cache`), and LLM pool status |

---

## Frontend Workbench: Landing & 3-Zone Clinical Studio

Built with **React 19 + Vite 8 + Lucide Icons** in a bespoke **Editorial Paper & Molecular Telemetry** aesthetic (`frontend/src/index.css`):

```mermaid
flowchart LR
    Hero["LandingPage.jsx (Split Hero · Animated DNA Helix · Live Bayesian Simulator)"] -->|"Launch Studio"| Shell["Layout.jsx (Floating Header · Cases & Health Drawer · Phenopacket Export)"]
    Shell -->|"Idle"| Intake["Centered Intake Stage (Notes · Onset Pills · Phenopacket Upload · 4 Vignettes)"]
    Shell -->|"Active"| Cockpit["3-Zone Balanced Clinical Cockpit"]

    subgraph Cockpit ["Active Diagnostic Workspace"]
        Left["Left Rail (280px): OnsetTimeline + PhenotypePanel"]
        Center["Center Stage: Rank #1 Posterior Hero Ring + Expandable Differential Dossiers"]
        Right["Sticky Right Rail (355px): Shannon IG Clarifier + Tabbed T1/T2/T3 Lab Roadmap"]
    end
```

- **Studio Cockpit (`App.jsx`)**: Keeps intake distraction-free until submitted, then arranges evidence (left), Top-5 ranked differential & `#1` posterior ring (center), and live clarifier + Cost-vs-Yield lab roadmap (right) simultaneously above the fold.
- **Specialist Debate (`SpecialistDebate.jsx`)**: Switch between per-disease and per-specialist system views alongside Red-Team objections and citation audit badges.
- **3-Tier Knowledge Graph (`GraphVisualization.jsx`)**: Interactive pan/zoom SVG topology linking `Patient Phenotypes -> Candidate Diseases -> Causative Genes`, plus inspectable Cypher template toggle.
- **Benchmarks (`BenchmarkView.jsx`)**: Live recall comparison bars, MRR, latency, and ablation table loaded from `/v1/benchmarks`.

---

## Zero-Login Vignettes & GA4GH Phenopacket v2

Built-in vignettes (`backend/app/vignettes.py`) enable 1-click evaluation without sign-in:

1. **Neuromuscular (`vignette-dmd`)**: *6yo Boy · Progressive Proximal Weakness, Gowers Sign & CK 14,500 U/L* (`DMD`)
2. **Connective Tissue (`vignette-marfan`)**: *14yo Adolescent · Tall Stature, Ectopia Lentis & Aortic Root Dilation* (`FBN1`)
3. **Metabolic Lysosomal (`vignette-pompe`)**: *4mo Infant · Hypotonia, Cardiomegaly & Macroglossia* (`GAA`)
4. **Neurodevelopmental (`vignette-rett`)**: *3yo Girl · Developmental Regression, Hand Stereotypies & Secondary Microcephaly* (`MECP2`)

You can also drag-and-drop any `.phenopacket.json` file (such as those in `backend/evals/dataset_100/`) directly into the intake composer and export completed workups as valid Phenopacket v2 bundles.

---

## Repository Structure

```text
Odyssey-Solver/
├── backend/
│   ├── app/
│   │   ├── main.py                      # FastAPI server + 9 REST / SSE endpoints
│   │   ├── config.py                    # Weights, frequency tables, onset buckets & LLM pool
│   │   ├── queries.py                   # Cypher query templates
│   │   ├── scoring.py                   # Disease identifier normalization & matching
│   │   ├── vignettes.py                 # 4 zero-login anonymized vignettes
│   │   ├── agents/
│   │   │   ├── workflow.py              # LangGraph 6-specialist fan-out, critic, CMO & roadmap
│   │   │   ├── guardrails.py            # Contradiction, onset, divergence & 3-tier lab roadmap
│   │   │   └── citation_verifier.py     # Deterministic HP / ORPHA / OMIM / NCBI PMID verifier
│   │   ├── graph/
│   │   │   ├── knowledge_store.py       # HPO + Orphanet + gene store & pickle builder
│   │   │   ├── mica_bayes.py            # Alg 1 (Resnik MICA) & Alg 2 (Bayesian LR)
│   │   │   ├── info_gain.py             # Alg 3 (Vectorized NumPy Shannon IG)
│   │   │   └── ingest_ontology.py       # Unified Neo4j batch UNWIND loader & index builder
│   │   └── schemas/
│   │       ├── state.py                 # LangGraph state & API Pydantic schemas
│   │       └── phenopacket.py           # GA4GH Phenopacket v2 parser & exporter
│   ├── data/                            # HPO + Orphanet datasets + .ontology_cache_v2.pkl
│   ├── evals/                           # dataset_100/ (100 phenopackets), results.json & harness
│   ├── scripts/fetch_datasets.py        # Biomedical ontology downloader
│   ├── tests/test_algorithms.py         # 6 unit & FastAPI integration tests
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx                      # Intake + 3-Zone Clinical Cockpit orchestrator
│   │   ├── index.css                    # Paper/telemetry design system & animations
│   │   ├── components/                  # LandingPage, Layout, CaseInput, RankingList/Card,
│   │   │                                # ClarifierPanel, NextStepsPanel, OnsetTimeline,
│   │   │                                # PhenotypePanel, SpecialistDebate, GraphVisualization,
│   │   │                                # BenchmarkView, CaseHistory, HealthStatus, PipelineProgress
│   │   ├── hooks/                       # useAnalysis.js (SSE + clarifier), useCases.js
│   │   └── utils/                       # api.js, constants.js
│   ├── package.json
│   └── vercel.json
├── docs/
│   ├── ARCHITECTURE.md                  # Topology, Neo4j schema & Clarifier sequence
│   └── ALGORITHMS.md                    # Exact equations & parameters
├── PROJECT_DOCUMENTATION.md             # Master technical & clinical manual
└── render.yaml                          # Render deployment blueprint
```

---

## Local Setup, Neo4j Ingestion & Testing

### 1. Environment Variables
Copy `backend/.env.example` to `backend/.env`:

```env
NEO4J_URI=neo4j+s://your-instance.databases.neo4j.io
NEO4J_USER=your_neo4j_user
NEO4J_PASSWORD=your_neo4j_password
LLM_MODEL=groq:openai/gpt-oss-120b
GROQ_API_KEY=your_groq_api_key
NVIDIA_API_KEY=nvapi-your_nvidia_nim_key_here
NCBI_EMAIL=your_email@example.com
```
*(Odyssey-Dx V2 runs cleanly in offline deterministic `OntologyKnowledgeStore` mode even if Neo4j or LLM API keys are left blank.)*

### 2. Backend Setup, Data Ingestion & Tests

```bash
cd backend
python -m venv .venv
# Activate venv (Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt

# 1. Fetch HPO + Orphanet + gene datasets (already cached in backend/data if cloned with data)
python scripts/fetch_datasets.py

# 2. Optional: ingest 19k HPO nodes, IS_A edges, 12.8k diseases, and genes into Neo4j
python -m app.graph.ingest_ontology

# 3. Verify all algorithms and FastAPI endpoints (6/6 tests)
pytest -v tests/test_algorithms.py

# 4. Run the FastAPI SSE backend
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup, Lint & Build

```bash
cd frontend
npm install
npm run dev     # Starts Vite HMR server at http://localhost:5173
npm run lint    # Oxlint verification (0 errors, 0 warnings)
npm run build   # Production build into frontend/dist/
```

---

## Cloud & Docker Deployment

- **Backend on Render (`render.yaml`)**: Points to `rootDir: backend`, installs `requirements.txt`, starts `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and probes `/v1/health`.
- **Docker Container (`backend/Dockerfile`)**: Uses `python:3.13-slim`, bundles `app/`, `evals/`, `scripts/`, and `data/`, and exposes port `8000`.
- **Frontend on Vercel (`frontend/vercel.json`)**: Serves SPA static assets from `frontend/dist` with SPA fallback rewrites; configure `VITE_API_URL` to your deployed FastAPI URL.

---

## Further Documentation

- **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — Detailed architecture diagrams, Neo4j schema, and runtime failover.
- **[`docs/ALGORITHMS.md`](docs/ALGORITHMS.md)** — Full formulas for Resnik `MICA`, `Bayesian LR`, `Shannon IG`, and `CMO` scoring.
- **[`PROJECT_DOCUMENTATION.md`](PROJECT_DOCUMENTATION.md)** — Complete system manual and operational reference.
- **[`frontend/README.md`](frontend/README.md)** — React 19 + Vite Clinical Studio component reference.
