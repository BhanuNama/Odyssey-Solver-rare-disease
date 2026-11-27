# Odyssey-Dx — Bayesian GraphRAG & Multi-Agent Rare Disease Decision Support

> **Hierarchy-Aware HPO `MICA` Matching · Orphanet Frequency Bayesian Inference · Active Information-Gain Clarifier · Verified Multi-Specialist Debate**

Odyssey-Dx is an investigational clinical decision support platform for rare genetic disorders. Instead of prompting a black-box LLM directly over unstructured text, Odyssey-Dx anchors clinical notes and `.phenopacket.json` records onto a **Neo4j Knowledge Graph & Ontology Store** enriched with **Human Phenotype Ontology (`hp.obo`) ancestry** and **Orphanet phenotype frequency & age-of-onset priors**, computes calibrated **Bayesian Likelihood-Ratio posteriors**, guides clinicians with **Shannon Entropy clarifying questions**, and orchestrates an **evidence-verified 6-specialist LangGraph board**.

> **Advisory Disclaimer:** Odyssey-Dx is a research and educational decision-support prototype, not a cleared clinical diagnostic device.

---

## Key Capabilities

- **Semantic Hierarchy (`IS_A*` MICA):** Resolves child-to-parent ontology mismatches (e.g., specific seizure subtypes mapping cleanly to parent seizure nodes) via Resnik Most Informative Common Ancestor similarity (`backend/app/graph/mica_bayes.py`).
- **Frequency-Weighted Bayesian Posteriors:** Uses real Orphanet prevalence tiers (`en_product4.xml` — *Obligate 0.99, Very Frequent 0.89, Frequent 0.55, Occasional 0.17, Excluded 0.01*) for mathematically grounded present (`LR+`) and absent (`LR-`) likelihood updates.
- **Zero-LLM "Next Best Question" Clarifier:** Ranks candidate confirmatory exams/symptoms by Shannon Information Gain (`backend/app/graph/info_gain.py`), updating differential probabilities and the 3-Tier Knowledge Graph live on Yes/No toggles via `POST /v1/clarify`.
- **Onset-Aware Clinical Timeline + Testing Roadmap:** Filters congenital, infantile, childhood, adolescent, and adult-onset mismatches using `en_product9_ages.xml` and structures confirmatory workup into *Tier 1 Screening Lab → Tier 2 Targeted Gene Panel → Tier 3 Trio Exome*.
- **Citation-Locked Specialist Board:** Runs 6 parallel LangGraph specialists (`Send` fan-out) + Red-Team Critic with divergence-triggered rebuttal (max 1 turn) and deterministic `HP:` / `ORPHA:` / `OMIM:` / `PMID:` verification via NCBI E-Utilities (`backend/app/agents/citation_verifier.py`).
- **GA4GH Phenopacket Native + 1-Click Vignettes:** Zero-login anonymized demo cases (`GET /v1/vignettes`) + full `.phenopacket.json` import/export (`POST /v1/phenopacket/parse`, `POST /v1/phenopacket/export`).

---

## Reproducible Benchmark (`100` Published GA4GH Phenopackets)

Run the automated ablation script comparing baselines across `100` public GA4GH Phenopacket cases (`backend/evals/dataset_100/`):

```bash
cd backend
python -m evals.run_phenopackets_eval --cases evals/dataset_100
```

| Engine Variant | Top-1 Recall | Top-3 Recall | Top-5 Recall | MRR | Avg Latency | Verified Citations |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Direct Exact-Term Baseline (No `IS_A*` / No Priors) | 43.0% | 53.0% | 57.0% | 0.488 | 7.70 ms | — |
| V1 Flat HPO Overlap (`IS_A*` IC Sum) | 16.0% | 24.0% | 31.0% | 0.213 | 176.54 ms | — |
| **Odyssey-Dx V2 (`MICA` + Bayesian `LR` + Onset + Verifier)** | **57.0%** | **71.0%** | **74.0%** | **0.642** | **113.01 ms** | **100.0% (`0` fabricated IDs)** |

*(Measured via `evals/results.json` matching Exact Disease ID OR Causative Gene against `12,883` indexed diseases and `19,894` HPO terms.)*

---

## Local Setup

### 1. Environment Variables
Copy `backend/.env.example` to `backend/.env`:
```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password
LLM_MODEL=groq:llama-3.3-70b-versatile
GROQ_API_KEY=your_groq_key
NCBI_EMAIL=your_email@example.com
```
*(Note: Odyssey-Dx V2 also runs in deterministic local KnowledgeStore mode if Neo4j or LLM keys are omitted.)*

### 2. Fetch Datasets & Ingest Ontologies
```bash
cd backend
python scripts/fetch_datasets.py
# Optional when Neo4j is configured:
python -m app.graph.ingest_ontology
```

### 3. Run Tests, Backend & Frontend
```bash
# Run unit & API tests
cd backend
pytest -v tests/test_algorithms.py

# Terminal 1 — FastAPI SSE Engine
uvicorn app.main:app --reload --port 8000

# Terminal 2 — React Workbench
cd frontend && npm install && npm run dev
```

---

## Tech Stack

- **Knowledge Graph:** Neo4j (`Lucene Fulltext`, `IS_A*` Hierarchy, Orphanet Frequency & Onset Edges) + Cached Python Ontology Store
- **Scoring & Algorithms:** Python · NumPy (`Resnik MICA`, `Bayesian LR`, `Shannon Information Gain`)
- **Multi-Agent Orchestration:** LangGraph (`Send` Parallel Specialists + Divergence Gate) · FastAPI SSE · NCBI E-Utilities Verifier
- **Frontend Workbench:** React · Vite · Interactive Clarifier, Onset Timeline, 3-Tier Graph & Benchmarks UI
