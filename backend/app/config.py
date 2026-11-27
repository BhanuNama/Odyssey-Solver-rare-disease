"""
Configuration and environment settings for Odyssey-Dx V2.

All tuneable constants live here. Connection details and API keys are read
from environment variables so nothing is hard-coded.
"""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
EVALS_DIR = BACKEND_DIR / "evals"

load_dotenv(BACKEND_DIR / ".env")

# ── Neo4j connection ─────────────────────────────────────────────
NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER") or os.getenv("NEO4J_USERNAME", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")

# ── LLM provider ─────────────────────────────────────────────────
LLM_MODEL = os.getenv("LLM_MODEL", "groq:openai/gpt-oss-120b")
LLM_FALLBACK_MODELS: list[str] = [
    m.strip()
    for m in os.getenv(
        "LLM_FALLBACK_MODELS",
        "nim:nvidia/nemotron-3.5-super-vl-120b-a12b,groq:qwen/qwen3.8-27b,nim:nvidia/nemotron-3.5-bolt-e4b,groq:openai/gpt-oss-20b,nim:minimaxai/minimax-m3.1-flash",
    ).split(",")
    if m.strip()
]

# ── NCBI E-Utilities ─────────────────────────────────────────────
NCBI_EMAIL = os.getenv("NCBI_EMAIL", "odyssey-dx@example.org")
NCBI_API_KEY = os.getenv("NCBI_API_KEY", "")

# ── Orchestration constants ──────────────────────────────────────
MAX_REBUTTAL_ROUNDS: int = 1       # Divergence-triggered rebuttal gate: at most 1 rebuttal turn
GRAPH_WEIGHT: float = 0.65         # Weight of Bayesian + MICA posterior in composite score
PANEL_WEIGHT: float = 0.35         # Weight of specialist panel consensus
MAJOR_PENALTY: float = 0.08        # Score deduction per major objection
CONTRADICTION_FACTOR: float = 0.6  # Legacy V1 multiplier (retained for V1 ablation comparison)
CANDIDATES_KEPT: int = 10          # Top-10 shortlist given to IG clarifier & agents
RANKING_SIZE: int = 5              # Number of diseases in final output
FULLTEXT_CUTOFF: float = 1.0       # Minimum Neo4j full-text score to accept

# ── Body systems & 6 parallel specialists ────────────────────────
BODY_SYSTEMS = [
    "neurology",
    "metabolic",
    "genetics",
    "cardiology",
    "musculoskeletal",
    "sensory",
    "other",
]

SPECIALIST_SYSTEMS = [
    "neurology",
    "genetics",
    "metabolic",
    "musculoskeletal",
    "cardiology",
    "sensory",
]

# ── Algorithm 2: Orphanet & HPO Frequency Priors P(f | D) ───────
FREQUENCY_PROBS: dict[str, float] = {
    "HP:0040280": 0.99,  # Obligate (100%)
    "HP:0040281": 0.89,  # Very frequent (80-99%)
    "HP:0040282": 0.55,  # Frequent (30-79%)
    "HP:0040283": 0.17,  # Occasional (5-29%)
    "HP:0040284": 0.04,  # Very rare (1-4%)
    "HP:0040285": 0.01,  # Excluded (0%)
    "obligate": 0.99,
    "very frequent": 0.89,
    "frequent": 0.55,
    "occasional": 0.17,
    "very rare": 0.04,
    "excluded": 0.01,
}
DEFAULT_FREQUENCY_PROB: float = 0.50

# ── Normalized Onset Buckets ─────────────────────────────────────
ONSET_BUCKETS = [
    "congenital",   # Antenatal / Neonatal / Congenital
    "infancy",      # Infancy (< 2 years)
    "childhood",    # Childhood / Juvenile (2 - 15 years)
    "adolescent",   # Adolescent (15 - 18 years)
    "adult",        # Young adult / Adult / Elderly (> 18 years)
]
