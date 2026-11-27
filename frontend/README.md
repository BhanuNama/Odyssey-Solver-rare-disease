# Odyssey-Dx V2 — Frontend Clinical Studio

Interactive React 19 + Vite 8 workbench styled with a **"Clinical Paper Atelier × Precision Molecular Telemetry"** design system ([index.css](src/index.css)).

---

## Workspace Flow & Component Architecture

```mermaid
flowchart TD
    L["LandingPage.jsx (Split Hero · SVG DNA Helix · Live Bayesian Simulator)"] -->|"Launch Studio"| Nav["Layout.jsx (Floating Header · Cases & Health Drawer · Phenopacket Export)"]
    Nav --> Tab{"Active View"}
    Tab -->|"Overview (Idle)"| Intake["CaseInput.jsx (4 Vignettes · Onset Pills · .phenopacket.json Import)"]
    Tab -->|"Overview (Active)"| Cockpit["3-Zone Clinical Cockpit (App.jsx)"]
    Tab -->|"Specialist Debate"| Debate["SpecialistDebate.jsx (Disease / System View + Citation Audit)"]
    Tab -->|"Knowledge Graph"| Graph["GraphVisualization.jsx (Interactive 3-Tier SVG Graph + Cypher Inspector)"]
    Tab -->|"Benchmarks"| Bench["BenchmarkView.jsx (100-Case Phenopacket Ablation Telemetry)"]

    subgraph Cockpit ["3-Zone Clinical Cockpit"]
        Left["Left Rail: OnsetTimeline.jsx + PhenotypePanel.jsx"]
        Center["Center Stage: RankingList.jsx (#1 Posterior Ring) + RankingCard.jsx"]
        Right["Right Rail: ClarifierPanel.jsx (<30ms IG) + NextStepsPanel.jsx (T1/T2/T3 Tabs)"]
    end
```

---

## State & API Layer

- **`src/hooks/useAnalysis.js`**: Connects to `POST /v1/diagnose/stream` (SSE) with automatic fallback to `POST /v1/diagnose`, plus optimistic `< 30 ms` live updates via `POST /v1/clarify`.
- **`src/hooks/useCases.js`**: Persists up to 20 completed diagnostic sessions in browser `localStorage` (`rds_case_history`).
- **`src/utils/api.js`**: Typed fetch wrappers for diagnosis, SSE streaming, Shannon IG clarifier updates, vignettes, Phenopacket v2 parse/export, benchmarks, and health telemetry.

---

## Commands

```bash
npm install     # Install React 19, Lucide icons, Vite, and Oxlint
npm run dev     # Start dev server (http://localhost:5173 -> backend :8000)
npm run lint    # Run Oxlint checks (0 errors, 0 warnings)
npm run build   # Bundle production build into dist/
```

Set `VITE_API_BASE` in `.env` (or Vercel Environment Variables) when targeting a deployed FastAPI backend (defaults to `http://localhost:8000` in [constants.js](src/utils/constants.js)).
