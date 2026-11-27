# Odyssey-Dx V2 — System Architecture

## Overview

Odyssey-Dx V2 separates **deterministic biomedical ontology inference** from **multi-agent clinical reasoning and verification**:

1. **Ontology & Prior Knowledge Layer (`backend/app/graph/knowledge_store.py`, `ingest_ontology.py`)**
   - Parses `hp.obo` (~19,894 non-obsolete HPO terms, transitive `IS_A*` ancestor closures, and Information Content $\text{IC}(t)$).
   - Merges `phenotype.hpoa`, Orphanet `en_product4.xml` (clinical prevalence tiers), `en_product9_ages.xml` (age-of-onset priors), `en_product6.xml`, and `genes_to_disease.txt` across ~12,883 rare diseases.
   - Syncs to Neo4j via `python -m app.graph.ingest_ontology` and maintains an in-memory cache for sub-30 ms interactive updates.

2. **Deterministic Scoring & Active Clarifier (`mica_bayes.py`, `info_gain.py`)**
   - **Algorithm 1 (`MICA`)**: Resolves parent-child HPO granularity mismatches using Resnik Most Informative Common Ancestor similarity over `IS_A*` closures.
   - **Algorithm 2 (`Bayesian LR`)**: Updates disease log-odds across present (`LR+`) and explicitly excluded (`LR-`) findings weighted by Orphanet frequency priors and onset compatibility, normalizing Top-K scores into calibrated 0–100% posteriors.
   - **Algorithm 3 (`Shannon IG`)**: Vectorized NumPy conditional entropy reduction over Top-10 candidates to surface the Top-3 Yes/No clarifying checks in `< 20 ms` via `POST /v1/clarify`.

3. **Citation-Verified LangGraph Specialist Board (`backend/app/agents/`)**
   - **6 Parallel Specialists** (`neurology`, `genetics`, `metabolic`, `musculoskeletal`, `cardiology`, `sensory`) dispatched via LangGraph `Send`.
   - **Red-Team Critic + Divergence Rebuttal Gate**: Flags `Obligate Contradiction`, onset mismatches, and specialist splits, triggering at most 1 targeted rebuttal round.
   - **Algorithm 4 (`citation_verifier.py`)**: Deterministically checks `HP:*`, `ORPHA:*`/`OMIM:*`, and `PMID:*` (via NCBI E-Utilities `esummary`) before Chief Medical Officer (`cmo_node`) synthesis and 3-Tier Testing Roadmap generation.

4. **Interactive Workbench (`frontend/src/`)**
   - Zero-login 1-click clinical vignettes + GA4GH `.phenopacket.json` import/export.
   - Live Diagnostic Clarifier sidebar, Age-of-Onset Evolution Strip, 3-Tier Knowledge Graph (`Phenotypes -> Diseases -> Genes`), and 100-Case Benchmarks view.
