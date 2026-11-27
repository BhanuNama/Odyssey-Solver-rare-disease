# Odyssey-Dx V2 — System Architecture

Odyssey-Dx V2 strictly separates **deterministic biomedical ontology math** (in-memory `OntologyKnowledgeStore` + Neo4j) from **multi-agent clinical deliberation** (LangGraph + Groq/NVIDIA NIM pool) so hallucinations cannot corrupt disease priors or fabricate medical identifiers.

---

## 1. End-to-End Orchestration Topology

```mermaid
flowchart TD
    In["Clinical Note / Phenopacket v2 / Onset Filter"] --> N1["extract_node: HPO Grounding & Negation"]
    N1 --> N2["retrieve_node: Alg 1 MICA + Alg 2 Bayesian LR + Alg 3 Shannon IG"]
    N2 --> Gate1{"Candidates > 0?"}
    Gate1 -->|"No"| Stop["Return Empty Differential"]
    Gate1 -->|"Yes (Top-10)"| Fanout["LangGraph Send Fan-Out (6 Specialists)"]

    subgraph Board ["Parallel Specialist Board"]
        Fanout --> S1["neurology"]
        Fanout --> S2["genetics"]
        Fanout --> S3["metabolic"]
        Fanout --> S4["musculoskeletal"]
        Fanout --> S5["cardiology"]
        Fanout --> S6["sensory"]
    end

    Board --> N4["reviewer_node: Guardrails + Citation Verifier + Red-Team"]
    N4 --> Gate2{"Divergence or Obligate Contradiction AND round < 1?"}
    Gate2 -->|"Yes (Max 1 Turn)"| Fanout
    Gate2 -->|"No"| N5["cmo_node: Calibrated Composite Ranking (Top-5)"]
    N5 --> N6["plan_next_node: 3-Tier Testing Roadmap"]
    N6 --> Out["DiagnoseResponse / SSE Complete Event"]
```

---

## 2. Knowledge Graph & Prior Store (`backend/app/graph/`)

| Artifact | Role in V2 | Implementation |
| :--- | :--- | :--- |
| `hp.obo` | `19,894` non-obsolete HPO terms, alt-ID canonicalization, transitive `IS_A*` closures, Information Content `IC(t)` | `knowledge_store.py` |
| `phenotype.hpoa` + `en_product4.xml` | Disease–phenotype links weighted by Orphanet prevalence (`0.99` down to `0.01`) | `knowledge_store.py` |
| `en_product9_ages.xml` | Normalized disease onset priors (`congenital`, `infancy`, `childhood`, `adolescent`, `adult`) | `knowledge_store.py` |
| `en_product6.xml` + `genes_to_disease.txt` | Causative / associated gene symbols across `12,883` disorders | `knowledge_store.py` |
| `.ontology_cache_v2.pkl` | Prebuilt binary snapshot for sub-second API startup | `knowledge_store.py` |
| Neo4j Aura / Bolt (`ingest_ontology.py`) | Unified graph ingestion + `phenotype_names` Lucene fulltext index + ID property indexes | `ingest_ontology.py` |

### Neo4j Graph Schema

```mermaid
erDiagram
    DISEASE {
        string id "ORPHA / OMIM ID"
        string name "Canonical disease name"
        list onset_buckets "Normalized age-of-onset priors"
    }
    PHENOTYPE {
        string id "HP:0000000"
        string name "HPO preferred label"
        string synonyms "Pipe-delimited synonyms"
        float ic "Resnik Information Content"
    }
    GENE {
        string symbol "HGNC Gene Symbol"
    }

    DISEASE ||--o{ PHENOTYPE : "HAS_PHENOTYPE (freq_prob)"
    PHENOTYPE }o--o{ PHENOTYPE : "IS_A (HPO hierarchy)"
    DISEASE }o--o{ GENE : "CAUSED_BY / ASSOCIATED_WITH"
```

---

## 3. Sub-30ms Clarifier Loop (`POST /v1/clarify`)

Interactive refinement bypasses the LLM entirely and recomputes Top-10 Bayesian posteriors plus Top-3 Shannon Information Gain questions in pure Python + NumPy:

```mermaid
sequenceDiagram
    participant UI as "ClarifierPanel (React)"
    participant Hook as "useAnalysis Hook"
    participant API as "POST /v1/clarify"
    participant Algo as "mica_bayes + info_gain"

    UI->>Hook: Click Present / Absent / Skip on HPO Term
    Hook->>API: present_ids, absent_ids, skipped_ids, onset_filter
    API->>Algo: score_diseases_v2(...)
    Algo-->>API: Updated Top-10 bayesian_posterior & matched_hpo
    API->>Algo: select_next_best_questions(...)
    Algo-->>API: Top-3 IG-ranked unasked HPO questions
    API-->>Hook: ClarifyResponse (latency_ms < 30 ms)
    Hook-->>UI: Re-rank Center Spotlight & 3-Tier Graph Live
```

---

## 4. Resilience & Multi-Model Pool (`backend/app/agents/workflow.py`)

- **Free Multi-Provider Fallback Chain**: Initializes `LLM_MODEL` (`groq:openai/gpt-oss-120b` by default) followed by `LLM_FALLBACK_MODELS` spanning **Groq** (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) and **NVIDIA NIM** (`nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-bolt-e4b`, `minimaxai/minimax-m3.1-flash`).
- **Deterministic Fallback**: Every LLM node (`extract_node`, `specialist_worker_node`, `reviewer_node`) cleanly degrades to deterministic lexical HPO grounding, frequency-evidence specialist assessments, and rule-based guardrails if credentials are absent or rate limits exhaust the pool.
- **Checkpointing**: Uses LangGraph `MemorySaver` keyed by `thread_id` for session inspection via `GET /v1/cases/{thread_id}`.

---

## 5. Clinical Studio Spatial Layout (`frontend/src/`)

```mermaid
flowchart LR
    Top["Floating Top Command Bar (Cases Drawer · Health · Tabs · Export Phenopacket)"]
    subgraph Idle ["Idle State"]
        I1["Centered Intake Stage (Notes · Onset Pills · Phenopacket Upload · 4 Vignettes)"]
    end
    subgraph Cockpit ["Active 3-Zone Clinical Cockpit"]
        L["Left Evidence Rail (280px): Onset Alignment + Patient HPO Evidence"]
        C["Center Diagnostic Stage: Rank #1 Posterior Hero Ring + Expandable Differential Dossiers"]
        R["Sticky Right Decision Rail (355px): Shannon IG Clarifier + Tabbed T1/T2/T3 Lab Roadmap"]
    end
    Top --> Idle
    Idle -->|"Analyze"| Cockpit
```
