import { useState, useEffect } from 'react';
import {
  Dna,
  Brain,
  Microscope,
  Heart,
  Stethoscope,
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
              <Dna className="landing-brand-icon" size={20} />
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

      <section className="landing-hero">
        <div className="landing-float landing-float-1"><Brain size={22} className="text-indigo-500" /></div>
        <div className="landing-float landing-float-2"><Microscope size={22} className="text-blue-500" /></div>
        <div className="landing-float landing-float-3"><Heart size={22} className="text-rose-500" /></div>
        <div className="landing-float landing-float-4"><Dna size={22} className="text-violet-500" /></div>
        <div className="landing-float landing-float-5"><Activity size={22} className="text-teal-500" /></div>
        <div className="landing-float landing-float-6"><Stethoscope size={22} className="text-sky-500" /></div>

        <div className="landing-hero-content">
          <div className="landing-trust-badge">
            <Sparkles size={14} className="text-indigo-500" />
            <span>HPO MICA + Orphanet Bayesian LR + GA4GH Phenopackets</span>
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
              <span>Open Clinical Workbench (Zero Login)</span>
              <ArrowRight size={18} />
            </button>
            {onLaunchBenchmarks && (
              <button className="landing-btn landing-btn-ghost landing-btn-lg" onClick={onLaunchBenchmarks}>
                <BarChart3 size={18} />
                <span>View 100-Case Benchmarks</span>
              </button>
            )}
          </div>

          <div className="landing-hero-note">
            <ShieldAlert size={15} />
            <span>Research prototype — clinical decision support only, not a standalone diagnostic device</span>
          </div>
        </div>
      </section>

      <section className="landing-stats">
        <div className="landing-container">
          <div className="landing-stats-grid">
            <div className="landing-stat-card">
              <div className="landing-stat-number">12,880+</div>
              <div className="landing-stat-label">Rare diseases indexed</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">19,890+</div>
              <div className="landing-stat-label">HPO ontology terms</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">&lt; 30 ms</div>
              <div className="landing-stat-label">Zero-LLM Shannon IG clarifier</div>
            </div>
            <div className="landing-stat-card">
              <div className="landing-stat-number">6 + 1</div>
              <div className="landing-stat-label">Specialists &amp; Red-Team Critic</div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" id="features">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">V2 Core Algorithms</div>
            <h2 className="landing-section-title">
              <em>Four Mathematical</em> Engines Under the Hood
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
                <Compass size={24} />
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
              <h3>NCBI &amp; Graph Citation Lock</h3>
              <p>Deterministically verifies HP:*, ORPHA:*, and PMID:* citations against the graph and NCBI E-Utilities.</p>
            </div>
            <div className="landing-feature-card">
              <div className="landing-feature-icon" style={{ background: '#ECFDF5', color: '#059669' }}>
                <FileText size={24} />
              </div>
              <h3>GA4GH Phenopacket Native</h3>
              <p>Import/export official .phenopacket.json files plus 4 zero-login anonymized clinical vignettes.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-alt" id="how-it-works">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">Workflow</div>
            <h2 className="landing-section-title">
              From Clinical Notes to<br /><em>Calibrated Posteriors</em>
            </h2>
          </div>

          <div className="landing-steps">
            <div className="landing-step">
              <div className="landing-step-num">01</div>
              <div className="landing-step-content">
                <h3>Extract &amp; Onset Grounding</h3>
                <p>Parses free-text notes or .phenopacket.json into standardized positive/absent HPO terms and onset buckets.</p>
              </div>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">02</div>
              <div className="landing-step-content">
                <h3>MICA + Bayesian LR Scoring</h3>
                <p>Ranks 12,880+ disorders into calibrated 0–100% posterior probabilities using Orphanet frequencies.</p>
              </div>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">03</div>
              <div className="landing-step-content">
                <h3>Interactive Clarifier Sidebar</h3>
                <p>Clinicians click Yes/No/Skip on Top-3 Shannon IG questions to recompute probabilities in &lt;30 ms.</p>
              </div>
            </div>
            <div className="landing-step">
              <div className="landing-step-num">04</div>
              <div className="landing-step-content">
                <h3>Verified Specialist Debate</h3>
                <p>6 parallel specialists + Red-Team Critic + deterministic citation verifier + 3-tier Lab Roadmap.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" id="architecture">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">Open Biomedical Stack</div>
            <h2 className="landing-section-title">Built on <em>Peer-Reviewed</em> Ontologies</h2>
          </div>

          <div className="landing-arch-grid">
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Database size={28} className="text-indigo-600" /></div>
              <h3>Neo4j + Python Index</h3>
              <p>Full HPO IS_A* closures paired with fast in-memory NumPy matrix inference.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Layers size={28} className="text-indigo-600" /></div>
              <h3>LangGraph</h3>
              <p>Parallel Send-fanout specialist board with divergence-triggered rebuttal gate.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Activity size={28} className="text-indigo-600" /></div>
              <h3>Orphanet XMLs</h3>
              <p>en_product4.xml clinical prevalence tiers and en_product9_ages.xml onset priors.</p>
            </div>
            <div className="landing-arch-card">
              <div className="landing-arch-logo"><Users size={28} className="text-indigo-600" /></div>
              <h3>GA4GH Phenopackets</h3>
              <p>Standardized v2 import/export and 100-case reproducible evaluation suite.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" id="faq">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-badge-pill">FAQ</div>
            <h2 className="landing-section-title">Frequently Asked <em>Questions</em></h2>
          </div>
          <div className="landing-faq-list">
            <FaqItem
              q="How does the live Diagnostic Clarifier avoid slow LLM calls?"
              a="Algorithm 3 runs pure NumPy conditional entropy calculations over the Top-10 Bayesian candidates in under 20 ms via POST /v1/clarify, updating probabilities and the 3-Tier Knowledge Graph immediately."
            />
            <FaqItem
              q="How are hallucinated citations prevented?"
              a="Every HP:*, ORPHA:*, OMIM:*, and PMID:* token is deterministically checked against the HPO/Orphanet knowledge graph and NCBI E-Utilities esummary before CMO output is finalized."
            />
            <FaqItem
              q="Is this a clinical diagnostic device?"
              a="No. Odyssey-Dx V2 is an investigational research and decision-support prototype; all molecular and clinical findings require physician and geneticist confirmation."
            />
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-bottom">
            <span>Odyssey-Dx V2 · Bayesian GraphRAG Rare Disease Decision Support</span>
            <span>Research &amp; Educational Use Only</span>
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
