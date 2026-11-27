"""
Pydantic models and TypedDict state for Odyssey-Dx V2.

Three categories:
  1. LLM structured-output schemas
  2. LangGraph shared state (TypedDict)
  3. API request / response models (Diagnose, Clarify, Phenopacket, Benchmarks)
"""

from __future__ import annotations

import operator
from typing import Annotated, Any, Optional
from typing_extensions import TypedDict

from pydantic import BaseModel, Field


# ═══════════════════════════════════════════════════════════════════
# 1.  LLM STRUCTURED-OUTPUT SCHEMAS
# ═══════════════════════════════════════════════════════════════════

class ExtractedPhenotype(BaseModel):
    """A single clinical finding parsed from the notes."""
    text: str = Field(description="Original phrase from the notes")
    negated: bool = Field(description="True if the finding is explicitly absent, e.g. 'no seizures'")
    onset: str = Field(default="", description="Age or period of onset if mentioned, e.g. 'since age 3'")
    system: str = Field(default="other", description="Body system: neurology, metabolic, genetics, cardiology, musculoskeletal, sensory, or other")


class ExtractedPhenotypes(BaseModel):
    """All findings extracted from clinical notes by the LLM."""
    findings: list[ExtractedPhenotype] = Field(description="List of clinical findings with negation, onset, and body system")
    patient_onset_bucket: str = Field(
        default="",
        description="Normalized overall onset bucket if stated: congenital, infancy, childhood, adolescent, adult, or empty string",
    )


class SpecialistAssessment(BaseModel):
    """Assessment of a single candidate disease by one specialist."""
    disease_id: str = Field(description="Orphanet or OMIM disease ID")
    stance: str = Field(description="One of: support, oppose, neutral")
    confidence: float = Field(ge=0.0, le=1.0, description="Confidence in the stance, 0 to 1")
    rationale: str = Field(description="Brief reasoning for the stance")
    cited_hpo_codes: list[str] = Field(default_factory=list, description="HPO codes cited as evidence")
    cited_pmids: list[str] = Field(default_factory=list, description="Optional PubMed PMIDs cited as literature evidence")


class SpecialistOpinion(BaseModel):
    """Full opinion from one specialist agent."""
    system: str = Field(description="Body system this specialist covers")
    assessments: list[SpecialistAssessment] = Field(description="Assessment for each candidate disease")


class SpecialistPanel(BaseModel):
    """Opinions from multiple specialist body systems."""
    opinions: list[SpecialistOpinion] = Field(description="List of specialist opinions by system")


class ReviewObjection(BaseModel):
    """A single objection raised by the Red-Team reviewer."""
    disease_id: str = Field(description="Disease being challenged")
    severity: str = Field(description="minor or major")
    category: str = Field(default="clinical_mismatch", description="e.g. obligate_contradiction, onset_mismatch, divergence, unverified_citation")
    reason: str = Field(description="What is wrong or unsupported")


class Review(BaseModel):
    """Output from the Red-Team Critic agent."""
    objections: list[ReviewObjection] = Field(default_factory=list, description="Objections to specialist conclusions")
    needs_revision: bool = Field(description="Whether one targeted rebuttal round is warranted")
    summary: str = Field(default="", description="Overall critique summary")


# ═══════════════════════════════════════════════════════════════════
# 2.  LANGGRAPH SHARED STATE
# ═══════════════════════════════════════════════════════════════════

class GroundedPhenotype(TypedDict, total=False):
    """A phenotype that has been matched to an HPO code."""
    text: str
    hpo_id: str
    hpo_label: str
    negated: bool
    onset: str
    onset_bucket: str
    system: str


class CandidateDisease(TypedDict, total=False):
    """A disease from the MICA + Bayesian LR shortlist."""
    id: str
    name: str
    score: float
    graph_norm: float
    mica_score: float
    bayesian_posterior: float
    log_odds: float
    matched_hpo: list[str]
    contradicted_hpo: list[str]
    genes: list[str]
    onset_buckets: list[str]
    onset_compatible: bool


class RankedDisease(TypedDict, total=False):
    """A disease in the final ranking."""
    id: str
    name: str
    genes: list[str]
    final_score: float
    graph_norm: float
    mica_score: float
    bayesian_posterior: float
    panel_consensus: float
    matched_hpo: list[str]
    contradicted_hpo: list[str]
    onset_buckets: list[str]
    onset_compatible: bool
    open_objections: list[str]
    specialist_notes: list[str]
    verified_citations: list[dict]


class TestingRoadmap(TypedDict, total=False):
    """Cost-vs-yield stepwise laboratory & genomic testing roadmap."""
    tier1_screening: list[str]
    tier2_gene_panel: list[str]
    tier3_exome: list[str]
    onset_summary: str


class ClarifyingQuestion(TypedDict, total=False):
    """A Shannon Information-Gain Yes/No clarifying question."""
    hpo_id: str
    hpo_label: str
    question: str
    info_gain: float
    p_present: float
    splits_diseases: list[str]


class NextSteps(TypedDict, total=False):
    """Actionable next steps, clarifying questions, and testing roadmap."""
    examine_next: list[str]
    still_unexplained: list[str]
    clarifying_questions: list[ClarifyingQuestion]
    testing_roadmap: TestingRoadmap
    note: str


class DiagnosticState(TypedDict, total=False):
    """Shared state flowing through the LangGraph V2 pipeline."""
    notes: str
    patient_onset_bucket: str
    pre_grounded_phenotypes: list[GroundedPhenotype]
    phenotypes: list[GroundedPhenotype]
    candidates: list[CandidateDisease]
    clarifying_questions: list[ClarifyingQuestion]
    annotations: dict[str, list[dict]]
    opinions: Annotated[list[dict], operator.add]
    objections: list[dict]
    divergence_detected: bool
    obligate_contradiction: bool
    citation_report: dict[str, Any]
    needs_revision: bool
    round: int
    ranking: list[RankedDisease]
    next_steps: NextSteps


# ═══════════════════════════════════════════════════════════════════
# 3.  API REQUEST / RESPONSE MODELS
# ═══════════════════════════════════════════════════════════════════

class PhenotypeIn(BaseModel):
    """Structured HPO phenotype input (used by clarifier & phenopacket import)."""
    hpo_id: str
    hpo_label: str = ""
    text: str = ""
    negated: bool = False
    onset: str = ""
    onset_bucket: str = ""
    system: str = "other"


class DiagnoseRequest(BaseModel):
    """POST /v1/diagnose and /v1/diagnose/stream request body."""
    notes: str = Field(default="", description="Free-text clinical notes")
    phenotypes: Optional[list[PhenotypeIn]] = Field(
        default=None,
        description="Optional pre-grounded HPO phenotypes (e.g., from GA4GH Phenopacket import)",
    )
    onset_filter: Optional[str] = Field(
        default=None,
        description="Optional age-of-onset bucket filter: congenital, infancy, childhood, adolescent, adult",
    )
    thread_id: Optional[str] = Field(default=None, description="Optional case identifier")


class ClarifyRequest(BaseModel):
    """POST /v1/clarify request body — zero-LLM <30ms posterior & IG recomputation."""
    present_ids: list[str] = Field(default_factory=list)
    absent_ids: list[str] = Field(default_factory=list)
    skipped_ids: list[str] = Field(default_factory=list)
    onset_filter: Optional[str] = Field(default=None)
    top_k: int = Field(default=10, ge=1, le=25)


class ClarifyAnswerUpdate(BaseModel):
    """Convenience single-question update if provided alongside state."""
    hpo_id: str
    answer: str  # "yes" | "no" | "skip"


class ClarifyResponse(BaseModel):
    """POST /v1/clarify response."""
    candidates: list[dict[str, Any]]
    clarifying_questions: list[dict[str, Any]]
    latency_ms: float
    present_count: int
    absent_count: int


class PhenotypeOut(BaseModel):
    """A grounded phenotype in the API response."""
    text: str = ""
    hpo_id: str
    hpo_label: str = ""
    negated: bool = False
    onset: str = ""
    onset_bucket: str = ""
    system: str = "other"


class RankedDiseaseOut(BaseModel):
    """A ranked disease in the API response."""
    id: str
    name: str
    genes: list[str] = []
    final_score: float
    graph_norm: float
    mica_score: float = 0.0
    bayesian_posterior: float = 0.0
    panel_consensus: float = 0.0
    matched_hpo: list[str] = []
    contradicted_hpo: list[str] = []
    onset_buckets: list[str] = []
    onset_compatible: bool = True
    open_objections: list[str] = []
    specialist_notes: list[str] = []
    verified_citations: list[dict[str, Any]] = []


class NextStepsOut(BaseModel):
    """Next steps, clarifying questions, and testing roadmap."""
    examine_next: list[str] = []
    still_unexplained: list[str] = []
    clarifying_questions: list[dict[str, Any]] = []
    testing_roadmap: dict[str, Any] = {}
    note: str = ""


class DiagnoseResponse(BaseModel):
    """POST /v1/diagnose response body."""
    phenotypes: list[PhenotypeOut]
    ranking: list[RankedDiseaseOut]
    next_steps: NextStepsOut
    thread_id: str
    clarifying_questions: list[dict[str, Any]] = []
    opinions: list[dict[str, Any]] = []
    objections: list[dict[str, Any]] = []
    citation_report: dict[str, Any] = {}
    patient_onset_bucket: str = ""
    rebuttal_triggered: bool = False


class PhenopacketImportRequest(BaseModel):
    """POST /v1/phenopacket/parse request."""
    phenopacket: dict[str, Any]


class PhenopacketExportRequest(BaseModel):
    """POST /v1/phenopacket/export request."""
    case_id: str = "odyssey-case-1"
    phenotypes: list[PhenotypeIn]
    ranking: list[dict[str, Any]] = []
    onset_bucket: str = ""


class HealthResponse(BaseModel):
    """GET /v1/health response."""
    api: str = "ok"
    neo4j: str = "unknown"
    llm: str = "unknown"
    knowledge_store: str = "unknown"
    diseases_indexed: int = 0
    phenotypes_indexed: int = 0
