import { useState, useEffect } from 'react';
import {
  Dna,
  Brain,
  Microscope,
  Heart,
  Sparkles,
  FileText,
  Network,
  Users,
  Scale,
  ShieldCheck,
  Compass,
  ArrowRight,
  ShieldAlert,
  ChevronDown,
  Database,
  Layers,
  Activity,
  BarChart3,
  Zap,
  CheckCircle2,
} from 'lucide-react';

export default function LandingPage({ onLaunchApp, onLaunchBenchmarks }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="landing">
      <nav className={`landing-nav${scrolled ? ' scrolled' : ''}`}>
        <div className="landing-nav-inner">
          <div className="landing-brand">
            <div className="landing-brand-icon-box">
              <Dna size={20} />
            </div>
            <span className="landing-brand-text">Odyssey-Dx V2</span>
          </div>

          <ul className="landing-nav-links">
            <li><a href="#features">Algorithms</a></li>
            <li><a href="#how-it-works">Pipeline</a></li>
            <li><a href="#architecture">Standards</a></li>
            <li><a href="#faq">FAQ</a></li>
          </ul>

          <div className="flex items-center gap-sm">
            {onLaunchBenchmarks && (
              <button className="landing-btn landing-btn-ghost" onClick={onLaunchBenchmarks}>
                <BarChart3 size={15} style={{ marginRight: 6 }} />
                Benchmarks
              </button>
            )}
            <button className="landing-btn landing-btn-primary" onClick={onLaunchApp}>
              Launch Workbench
              <ArrowRight size={15} style={{ marginLeft: 6 }} />
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero with Ambient DNA Helix & Graph Lattice VFX ───────── */}
      <section className="landing-hero">
        <svg className="dna-backdrop-svg" viewBox="0 0 1440 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="dnaGradA" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F6EF7" stopOpacity="0.12" />
              <stop offset="50%" stopColor="#0d9488" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id="dnaGradB" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#4F6EF7" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0d9488" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          {/* Twin helical waves */}
          <path
            className="dna-strand-anim"
            d="M-40 240 C 180 90, 340 390, 560 240 C 780 90, 960 390, 1180 240 C 1320 140, 1400 260, 1480 240"
            fill="none"
            stroke="url(#dnaGradA)"
            strokeWidth="2.5"
          />
          <path
            className="dna-strand-anim-rev"
            d="M-40 240 C 180 390, 340 90, 560 240 C 780 390, 960 90, 1180 240 C 1320 340, 1400 220, 1480 240"
            fill="none"
            stroke="url(#dnaGradB)"
            strokeWidth="2.5"
          />
          {/* Base-pair rungs */}
          {[140, 260, 420, 560, 700, 860, 1020, 1180, 1300].map((x, idx) => (
            <g key={x}>
              <line
                x1={x}
                y1={idx % 2 === 0 ? 165 : 295}
                x2={x}
                y2={idx % 2 === 0 ? 315 : 185}
                stroke="rgba(79, 110, 247, 0.14)"
                strokeWidth="1.5"
              />
              <circle
                className="dna-node-pulse"
                cx={x}
                cy={idx % 2 === 0 ? 165 : 295}
                r="4"
                fill={idx % 2 === 0 ? '#4F6EF7' : '#0d9488'}
                style={{ animationDelay: `${idx * 0.35}s` }}
              />
            </g>
          ))}
        </svg>

        <div className="landing-float landing-float-1"><Brain size={20} className="text-indigo-500" /></div>
        <div className="landing-float landing-float-2"><Microscope size={20} className="text-teal-600" /></div>
        <div className="landing-float landing-float-3"><Heart size={20} className="text-rose-500" /></div>
        <div className="landing-float landing-float-4"><Dna size={20} className="text-violet-500" /></div>

        <div className="landing-hero-content">
          <div className="landing-trust-badge">
            <Sparkles size={14} className="text-primary" />
            <span>HPO MICA · Orphanet Bayesian LR · GA4GH Phenopackets</span>
          </div>

          <h1 className="landing-hero-title">
            Precision Bayesian<br />
            <em>GraphRAG</em> for Rare Diseases
          </h1>

          <p className="landing-hero-sub">
            Hierarchy-aware HPO matching, Orphanet frequency likelihood ratios, zero-LLM Shannon
            information-gain clarifying checks, and a citation-verified 6-specialist board.
          </p>

          <div className="landing-hero-actions">
            <button className="landing-btn landing-btn-primary landing-btn-lg" onClick={onLaunchApp}>
              <span>Open Clinical Workbench</span>
              <ArrowRight size={18} />
            </button>
            {onLaunchBenchmarks && (
              <button className="landing-btn landing-btn-ghost landing-btn-lg" onClick={onLaunchBenchmarks}>
                <BarChart3 size={18} />
                <span>100-Case Benchmarks</span>
              </button>
            )}
          </div>

          <div className="landing-hero-note">
            <ShieldAlert size={15} />
            <span>Zero-login demo · Research decision support only, not a standalone diagnostic device</span>
          </div>

          {/* Interactive Papery Architecture Preview Card */}
          <div className="hero-showcase-card">
            <div className="flex items-center justify-between flex-wrap gap-sm">
              <div className="flex items-center gap-xs">
                <Dna size={16} className="text-primary" />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Live Clinical Reasoning Stack
                </span>
              </div>
              <span className="badge badge-green flex items-center gap-xs" style={{ fontSize: '0.68rem' }}>
                <CheckCircle2 size={11} />
                <span>74.0% Top-5 Recall · 100% Grounded Citations</span>
              </span>
            </div>

            <div className="hero-showcase-grid">
              <div className="hero-showcase-pill">
                <div className="text-xs font-mono text-primary" style={{ fontWeight: 700 }}>ALG 1 · MICA</div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 3 }}>IS_A* Ancestor Match</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>Resnik IC over 19,894 HPO nodes</div>
              </div>
              <div className="hero-showcase-pill">
                <div className="text-xs font-mono" style={{ fontWeight: 700, color: '#0d9488' }}>ALG 2 · BAYES LR</div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 3 }}>0–100% Posteriors</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>Orphanet Obligate → Excluded priors</div>
              </div>
              <div className="hero-showcase-pill">
                <div className="text-xs font-mono" style={{ fontWeight: 700, color: '#8b5cf6' }}>ALG 3 · SHANNON IG</div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 3 }}>Next-Best Question</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>&lt; 30 ms zero-LLM entropy splitter</div>
              </div>
              <div className="hero-showcase-pill">
                <div className="text-xs font-mono" style={{ fontWeight: 700, color: '#16a34a' }}>ALG 4 · VERIFIER</div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 3 }}>Citation-Locked Board</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>6 Specialists + NCBI PMID check</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats Strip ───────────────────────────────────────────── */}
      <section className="landing-stats">
        <div className="landing-container">
          <div className="landing-stats-grid">
            <div className="landing-stat-card">
              <div className="landing-stat-number">12,883</div>
              <div className="landing-stat-label">Rare diseases indexed</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">19,894</div>
              <div className="landing-stat-label">HPO phenotype terms</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">&lt; 30 ms</div>
              <div className="landing-stat-label">Zero-LLM IG clarifier</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">6 + 1</div>
              <div className="landing-stat-label">Specialists &amp; Red-Team Critic</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────── */}
      <section className="landing-section" id="features">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">V2 Core Engines</div>
            <h2 className="landing-section-title">
              <em>Mathematical Precision</em> Meets Clinical Debate
            </h2>
            <p className="landing-section-sub">
              Deterministic ontology math drives every rank before a single specialist agent speaks.
            </p>
          </div>

          <div className="landing-features-grid">
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#EEF2FF', color: '#4F6EF7' }}>
                <Network size={24} />
              </div>
              <h3>1. Resnik MICA Similarity</h3>
              <p>Resolves child-to-parent HPO granularity mismatches using transitive IS_A* closures and Information Content.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#F0FDF4', color: '#16a34a' }}>
                <Activity size={24} />
              </div>
              <h3>2. Orphanet Bayesian LR</h3>
              <p>Updates disease log-odds using real Orphanet prevalence tiers (Obligate 0.99 to Excluded 0.01) and onset priors.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#FFF7ED', color: '#ea580c' }}>
                <Zap size={24} />
              </div>
              <h3>3. Shannon IG Clarifier</h3>
              <p>Computes conditional entropy reduction across top candidates in &lt;20 ms to surface the top 3 Yes/No checks.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#FEF2F2', color: '#dc2626' }}>
                <Scale size={24} />
              </div>
              <h3>4. Divergence Rebuttal Gate</h3>
              <p>6 parallel specialists + Red-Team Critic with at most 1 targeted rebuttal on obligate contradictions or splits.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#F5F3FF', color: '#7c3aed' }}>
                <ShieldCheck size={24} />
              </div>
              <h3>5. NCBI &amp; Graph Citation Lock</h3>
              <p>Deterministically verifies HP:*, ORPHA:*, and PMID:* citations against the graph and NCBI E-Utilities.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#ECFDF5', color: '#059669' }}>
                <FileText size={24} />
              </div>
              <h3>6. GA4GH Phenopacket Native</h3>
              <p>Import/export official .phenopacket.json files plus 4 zero-login anonymized clinical vignettes.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Workflow (4-Column Balanced Grid) ─────────────────────── */}
      <section className="landing-section landing-section-alt" id="how-it-works">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">Workflow</div>
            <h2 className="landing-section-title">
              From Clinical Notes to <em>Calibrated Posteriors</em>
            </h2>
          </div>

          <div className="landing-steps">
            <div className="landing-step">
              <div className="landing-step-num">01</div>
              <h3>Extract &amp; Onset Grounding</h3>
              <p>Parses free-text notes or .phenopacket.json into standardized positive/absent HPO terms and onset buckets.</p>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">02</div>
              <h3>MICA + Bayesian LR</h3>
              <p>Ranks 12,883 disorders into calibrated 0–100% posterior probabilities using Orphanet frequencies.</p>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">03</div>
              <h3>Interactive Clarifier</h3>
              <p>Clinicians click Yes/No/Skip on Top-3 Shannon IG questions to recompute probabilities live.</p>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">04</div>
              <h3>Verified Specialist Board</h3>
              <p>6 parallel specialists + Red-Team Critic + deterministic citation verifier + 3-tier Lab Roadmap.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Architecture ──────────────────────────────────────────── */}
      <section className="landing-section" id="architecture">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">Open Biomedical Stack</div>
            <h2 className="landing-section-title">Built on <em>Peer-Reviewed</em> Ontologies</h2>
          </div>

          <div className="landing-arch-grid">
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Database size={26} className="text-primary" /></div>
              <h3>Neo4j Aura + Cache</h3>
              <p>Full HPO IS_A* closures paired with fast in-memory NumPy matrix inference.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Layers size={26} className="text-primary" /></div>
              <h3>LangGraph Send</h3>
              <p>Parallel 6-specialist fan-out with divergence-triggered rebuttal gate.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Compass size={26} className="text-primary" /></div>
              <h3>Orphanet Priors</h3>
              <p>en_product4.xml clinical prevalence tiers and en_product9_ages.xml onset windows.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Users size={26} className="text-primary" /></div>
              <h3>GA4GH Phenopackets</h3>
              <p>Standardized v2 import/export and 100-case reproducible evaluation suite.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Banner ────────────────────────────────────────────── */}
      <section className="landing-cta">
        <div className="landing-container">
          <div className="landing-cta-card">
            <h2 className="landing-cta-title">
              Ready to Shorten the<br /><em>Diagnostic Odyssey?</em>
            </h2>
            <p className="landing-cta-sub">
              Launch the interactive workbench with 1-click clinical vignettes, live Shannon IG clarification, and verified multi-agent reasoning.
            </p>
            <button className="landing-btn landing-btn-primary landing-btn-lg" onClick={onLaunchApp}>
              <span>Launch Clinical Workbench</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────── */}
      <section className="landing-section" id="faq">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">FAQ</div>
            <h2 className="landing-section-title">Frequently Asked <em>Questions</em></h2>
          </div>
          <div className="landing-faq-list">
            <FaqItem
              q="How does the live Diagnostic Clarifier avoid slow LLM calls?"
              a="Algorithm 3 runs vectorized NumPy conditional entropy calculations over the Top-10 Bayesian candidates in milliseconds via POST /v1/clarify, updating probabilities and the 3-Tier Knowledge Graph immediately."
            />
            <FaqItem
              q="How are hallucinated citations prevented?"
              a="Every HP:*, ORPHA:*, OMIM:*, and PMID:* token is deterministically checked against Neo4j / OntologyKnowledgeStore and NCBI E-Utilities esummary before CMO output is finalized."
            />
            <FaqItem
              q="Is this a clinical diagnostic device?"
              a="No. Odyssey-Dx V2 is an investigational research and decision-support prototype; all molecular and clinical findings require physician and geneticist confirmation."
            />
          </div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────── */}
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-grid">
            <div className="landing-footer-brand">
              <div className="landing-brand">
                <div className="landing-brand-icon-box"><Dna size={18} /></div>
                <span className="landing-brand-text">Odyssey-Dx V2</span>
              </div>
              <p>Bayesian GraphRAG &amp; citation-verified multi-specialist decision support for rare genetic diseases.</p>
            </div>
            <div>
              <h4>Platform</h4>
              <ul>
                <li><a href="#features">Core Algorithms</a></li>
                <li><a href="#how-it-works">Workflow</a></li>
                <li><a href="#architecture">Architecture</a></li>
                <li><a href="#faq">FAQ</a></li>
              </ul>
            </div>
            <div>
              <h4>Biomedical Standards</h4>
              <ul>
                <li><a href="https://hpo.jax.org" target="_blank" rel="noreferrer">HPO Consortium</a></li>
                <li><a href="https://www.orphadata.com" target="_blank" rel="noreferrer">Orphadata XMLs</a></li>
                <li><a href="https://www.ga4gh.org" target="_blank" rel="noreferrer">GA4GH Phenopackets</a></li>
                <li><a href="https://neo4j.com" target="_blank" rel="noreferrer">Neo4j AuraDB</a></li>
              </ul>
            </div>
            <div>
              <h4>Evaluation</h4>
              <ul>
                <li><a href="#features" onClick={(e) => { e.preventDefault(); onLaunchBenchmarks?.(); }}>100-Case Benchmark</a></li>
                <li><a href="#features" onClick={(e) => { e.preventDefault(); onLaunchApp?.(); }}>1-Click Vignettes</a></li>
              </ul>
            </div>
          </div>
          <div className="landing-footer-bottom">
            <span>Odyssey-Dx V2 · Bayesian GraphRAG Clinical Workbench</span>
            <span>Research &amp; Educational Decision Support Only</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`landing-faq-item${open ? ' open' : ''}`} onClick={() => setOpen(!open)}>
      <div className="landing-faq-q">
        <span>{q}</span>
        <ChevronDown size={18} className={`landing-faq-chevron${open ? ' open' : ''}`} />
      </div>
      {open && <div className="landing-faq-a">{a}</div>}
    </div>
  );
}
