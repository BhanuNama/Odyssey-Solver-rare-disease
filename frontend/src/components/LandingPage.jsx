import { useState, useEffect } from 'react';
import {
  Dna,
  ArrowRight,
  BarChart3,
  ShieldCheck,
  Sparkles,
  Network,
  Zap,
  Scale,
  FileJson,
  CheckCircle2,
  Activity,
  ChevronDown,
} from 'lucide-react';

const SIM_SYMPTOMS = [
  { id: 'ck', label: 'Markedly High CK', hpo: 'HP:0003236', boost: { dmd: 42, lgmd: 28, marfan: -18 } },
  { id: 'calf', label: 'Calf Pseudohypertrophy', hpo: 'HP:0003707', boost: { dmd: 36, lgmd: 12, marfan: -15 } },
  { id: 'lens', label: 'Ectopia Lentis', hpo: 'HP:0001083', boost: { dmd: -25, lgmd: -20, marfan: 68 } },
  { id: 'aorta', label: 'Aortic Root Aneurysm', hpo: 'HP:0002616', boost: { dmd: -18, lgmd: -15, marfan: 54 } },
];

export default function LandingPage({ onLaunchApp, onLaunchBenchmarks }) {
  const [scrolled, setScrolled] = useState(false);
  const [activeSims, setActiveSims] = useState(['ck', 'calf']);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleSim = (id) => {
    setActiveSims((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  // Compute live toy Bayesian normalization for interactive hero specimen card
  const raw = { dmd: 18, lgmd: 14, marfan: 12 };
  activeSims.forEach((sid) => {
    const item = SIM_SYMPTOMS.find((s) => s.id === sid);
    if (!item) return;
    raw.dmd = Math.max(2, raw.dmd + item.boost.dmd);
    raw.lgmd = Math.max(2, raw.lgmd + item.boost.lgmd);
    raw.marfan = Math.max(2, raw.marfan + item.boost.marfan);
  });
  const total = raw.dmd + raw.lgmd + raw.marfan;
  const posteriors = [
    { name: 'Duchenne Muscular Dystrophy', gene: 'DMD', pct: Math.round((raw.dmd / total) * 100), color: '#254edb' },
    { name: 'Limb-Girdle Muscular Dystrophy', gene: 'SGCA', pct: Math.round((raw.lgmd / total) * 100), color: '#0e7c66' },
    { name: 'Marfan Syndrome', gene: 'FBN1', pct: Math.max(1, 100 - Math.round((raw.dmd / total) * 100) - Math.round((raw.lgmd / total) * 100)), color: '#6338e8' },
  ].sort((a, b) => b.pct - a.pct);

  return (
    <div className="odyssey-landing">
      <div className="vellum-backdrop" />

      {/* ── Top Navigation ────────────────────────────────────────── */}
      <nav className={`odyssey-nav${scrolled ? ' scrolled' : ''}`}>
        <div className="odyssey-nav-inner">
          <div className="brand-mark" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="brand-emblem">
              <Dna size={20} />
            </div>
            <span className="brand-wordmark">
              Odyssey-<em>Dx</em>
            </span>
          </div>

          <ul className="nav-anchors">
            <li><a href="#engines">4 Engines</a></li>
            <li><a href="#workflow">Clinical Flow</a></li>
            <li><a href="#faq">FAQ</a></li>
          </ul>

          <div className="flex items-center gap-sm">
            {onLaunchBenchmarks && (
              <button className="btn-ink btn-ink-paper btn-sm" onClick={onLaunchBenchmarks}>
                <BarChart3 size={14} />
                <span>Benchmarks</span>
              </button>
            )}
            <button className="btn-ink btn-ink-primary btn-sm" onClick={onLaunchApp}>
              <span>Open Studio</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </nav>

      {/* ── Asymmetric Editorial Hero + Live DNA Specimen Card ─────── */}
      <section className="hero-stage">
        <div className="landing-wrap">
          <div className="hero-grid">
            <div className="anim-sheet">
              <div className="hero-eyebrow">
                <Sparkles size={13} />
                <span>Bayesian GraphRAG · 12,883 Rare Diseases · Zero Login</span>
              </div>

              <h1 className="hero-headline">
                Rare disease reasoning,<br />
                rebuilt as <em>mathematical proof.</em>
              </h1>

              <p className="hero-lead">
                Replace ungrounded LLM guessing with transitive HPO <strong>MICA</strong> similarity,
                Orphanet frequency <strong>Bayesian likelihood ratios</strong>, sub-30 ms{' '}
                <strong>Shannon entropy</strong> questions, and an evidence-locked 6-specialist board.
              </p>

              <div className="hero-cta-row">
                <button className="btn-ink btn-ink-cobalt btn-lg" onClick={onLaunchApp}>
                  <span>Enter Clinical Studio</span>
                  <ArrowRight size={17} />
                </button>
                {onLaunchBenchmarks && (
                  <button className="btn-ink btn-ink-paper btn-lg" onClick={onLaunchBenchmarks}>
                    <BarChart3 size={17} />
                    <span>100-Case Ablation (74% Top-5)</span>
                  </button>
                )}
              </div>

              <div className="hero-proof-strip">
                <span>19,894 HPO Terms</span>
                <span>&bull;</span>
                <span>286,049 Orphanet Links</span>
                <span>&bull;</span>
                <span>GA4GH Phenopacket v2</span>
                <span>&bull;</span>
                <span>Live NCBI Verifier</span>
              </div>
            </div>

            {/* Interactive DNA + Live Bayesian Specimen Deck */}
            <div className="specimen-deck anim-sheet" style={{ animationDelay: '90ms' }}>
              <div className="specimen-dna-canvas">
                <svg className="specimen-dna-svg" viewBox="0 0 460 170" preserveAspectRatio="xMidYMid slice">
                  <defs>
                    <linearGradient id="helixA" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.25" />
                      <stop offset="50%" stopColor="#34d399" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.3" />
                    </linearGradient>
                    <linearGradient id="helixB" x1="1" y1="0" x2="0" y2="0">
                      <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.25" />
                      <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#34d399" stopOpacity="0.3" />
                    </linearGradient>
                  </defs>
                  <path
                    className="specimen-helix-path"
                    d="M-20 85 C 50 20, 110 150, 180 85 C 250 20, 310 150, 380 85 C 430 40, 460 100, 490 85"
                    fill="none"
                    stroke="url(#helixA)"
                    strokeWidth="2.5"
                  />
                  <path
                    className="specimen-helix-path-2"
                    d="M-20 85 C 50 150, 110 20, 180 85 C 250 150, 310 20, 380 85 C 430 130, 460 70, 490 85"
                    fill="none"
                    stroke="url(#helixB)"
                    strokeWidth="2.5"
                  />
                  {[55, 115, 180, 245, 310, 375].map((x, i) => (
                    <g key={x}>
                      <line x1={x} y1={i % 2 === 0 ? 52 : 118} x2={x} y2={i % 2 === 0 ? 118 : 52} stroke="rgba(255,255,255,0.16)" strokeWidth="1.3" />
                      <circle className="specimen-node" cx={x} cy={i % 2 === 0 ? 52 : 118} r="3.5" fill={i % 2 === 0 ? '#34d399' : '#60a5fa'} style={{ animationDelay: `${i * 0.4}s` }} />
                    </g>
                  ))}
                </svg>

                <div className="flex items-center justify-between" style={{ position: 'relative', zIndex: 2 }}>
                  <span className="mono text-xs" style={{ color: '#93c5fd', fontWeight: 600 }}>
                    SPECIMEN TELEMETRY · LIVE SIMULATOR
                  </span>
                  <span className="tag-pill" style={{ background: 'rgba(52, 211, 153, 0.16)', color: '#6ee7b7', borderColor: 'rgba(52, 211, 153, 0.3)' }}>
                    <CheckCircle2 size={11} />
                    <span>Zero-LLM</span>
                  </span>
                </div>

                <div style={{ position: 'relative', zIndex: 2 }}>
                  <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem' }}>
                    Toggle clinical signs to watch Bayesian posteriors shift
                  </div>
                  <div className="mono text-xs" style={{ color: '#cbd5e1', marginTop: 2 }}>
                    IS_A* MICA + Orphanet LR+ / LR-
                  </div>
                </div>
              </div>

              {/* Interactive Symptom Toggle Chips */}
              <div className="flex flex-wrap gap-xs" style={{ marginBottom: 14 }}>
                {SIM_SYMPTOMS.map((s) => {
                  const on = activeSims.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSim(s.id)}
                      className={`sim-chip${on ? ' active' : ''}`}
                    >
                      {on ? '✓ ' : '+ '}
                      {s.label}
                    </button>
                  );
                })}
              </div>

              {/* Live Posterior Bars */}
              <div className="flex flex-col gap-sm">
                {posteriors.map((item) => (
                  <div key={item.gene} style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 10, padding: '8px 11px' }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                      <div className="flex items-center gap-xs">
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-primary)' }}>{item.name}</span>
                        <span className="tag-pill tag-paper mono" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>{item.gene}</span>
                      </div>
                      <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 800, color: item.color }}>
                        {item.pct}%
                      </span>
                    </div>
                    <div className="posterior-track">
                      <div className="posterior-fill" style={{ width: `${item.pct}%`, background: item.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4 Mathematical Engines (Asymmetrical Bento Grid) ────────── */}
      <section className="bento-section" id="engines">
        <div className="landing-wrap">
          <div className="section-kicker">Deterministic Architecture</div>
          <h2 className="section-h2">
            Four clean algorithms. <em>Zero black-box guesswork.</em>
          </h2>

          <div className="bento-grid">
            <div className="bento-card bento-span-7">
              <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                <span className="tag-pill tag-cobalt mono">ALGORITHM 01 · MICA</span>
                <Network size={20} className="text-primary" />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 6 }}>
                Hierarchy-Aware Resnik Similarity over <code>IS_A*</code>
              </h3>
              <p className="text-sm text-secondary" style={{ marginBottom: 14 }}>
                Patient notes often name specific subtypes like <em>Generalized tonic-clonic seizure</em> (<code>HP:0002069</code>)
                while disease annotations link to parent terms like <em>Seizure</em> (<code>HP:0001250</code>). Precomputed
                transitive ancestor closures resolve every granularity gap deterministically.
              </p>
              <div className="flex flex-wrap gap-xs">
                <span className="tag-pill tag-paper mono">19,894 HPO Nodes</span>
                <span className="tag-pill tag-paper mono">24,436 IS_A Edges</span>
                <span className="tag-pill tag-emerald mono">IC-Normalized</span>
              </div>
            </div>

            <div className="bento-card bento-span-5" style={{ background: 'linear-gradient(180deg, #fdfcf9 0%, #eef7f4 100%)' }}>
              <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                <span className="tag-pill tag-emerald mono">ALGORITHM 02 · BAYES LR</span>
                <Activity size={20} style={{ color: 'var(--emerald)' }} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 6 }}>
                Orphanet Frequency Log-Odds
              </h3>
              <p className="text-sm text-secondary" style={{ marginBottom: 14 }}>
                Weights present (<code>LR+</code>) and excluded (<code>LR-</code>) findings using real prevalence tiers from
                <code>en_product4.xml</code> and age-of-onset priors from <code>en_product9_ages.xml</code>.
              </p>
              <div className="flex flex-wrap gap-xs">
                <span className="tag-pill tag-emerald mono">Obligate 0.99</span>
                <span className="tag-pill tag-paper mono">Frequent 0.55</span>
                <span className="tag-pill tag-crimson mono">Excluded 0.01</span>
              </div>
            </div>

            <div className="bento-card bento-span-5" style={{ background: 'linear-gradient(180deg, #fdfcf9 0%, #f2f5fc 100%)' }}>
              <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                <span className="tag-pill tag-violet mono">ALGORITHM 03 · SHANNON IG</span>
                <Zap size={20} style={{ color: 'var(--violet)' }} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 6 }}>
                &lt; 30 ms Interactive Clarifier
              </h3>
              <p className="text-sm text-secondary" style={{ marginBottom: 14 }}>
                Vectorized NumPy entropy reduction across Top-10 candidates surfaces the Top-3 Yes/No confirmatory checks
                and recomputes differential probabilities &amp; the 3-Tier Graph instantaneously with zero LLM calls.
              </p>
              <span className="tag-pill tag-violet mono">POST /v1/clarify · Pure NumPy</span>
            </div>

            <div className="bento-card bento-span-7">
              <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                <span className="tag-pill tag-amber mono">ALGORITHM 04 · CITATION LOCK</span>
                <ShieldCheck size={20} style={{ color: 'var(--amber)' }} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 6 }}>
                6 Parallel Specialists + Divergence Rebuttal + NCBI Verifier
              </h3>
              <p className="text-sm text-secondary" style={{ marginBottom: 14 }}>
                Six domain specialists deliberate in parallel via LangGraph <code>Send</code>. If Top-2 specialists diverge
                or Red-Team flags an <em>Obligate Contradiction</em>, at most 1 rebuttal round runs, and all{' '}
                <code>HP:*</code>, <code>ORPHA:*</code>, and <code>PMID:*</code> citations are verified against Neo4j &amp; NCBI E-Utilities.
              </p>
              <div className="flex flex-wrap gap-xs">
                <span className="tag-pill tag-amber mono">Max 1 Rebuttal</span>
                <span className="tag-pill tag-emerald mono">Live NCBI esummary</span>
                <span className="tag-pill tag-paper mono">GA4GH Export</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Clinical Workflow Strip ──────────────────────────────── */}
      <section className="bento-section" id="workflow" style={{ paddingTop: 24 }}>
        <div className="landing-wrap">
          <div className="paper-sheet" style={{ padding: '28px 30px' }}>
            <div className="flex items-center justify-between flex-wrap gap-md" style={{ marginBottom: 22 }}>
              <div>
                <div className="section-kicker">End-to-End Studio Flow</div>
                <h2 className="section-h2" style={{ fontSize: '1.75rem' }}>
                  Designed for <em>zero-friction clinical clarity</em>
                </h2>
              </div>
              <button className="btn-ink btn-ink-primary" onClick={onLaunchApp}>
                <span>Try 4 Anonymized Vignettes</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="bento-grid" style={{ marginTop: 0 }}>
              {[
                { n: '01', title: 'Clinical Notes or Phenopacket', desc: 'Paste unstructured text, click 1 of 4 preset vignettes, or import .phenopacket.json.', icon: FileJson },
                { n: '02', title: 'Bayesian Differential + Onset', desc: 'Calibrated 0–100% posteriors filtered by Congenital, Infancy, Childhood, or Adult onset.', icon: Activity },
                { n: '03', title: 'Yes / No Shannon IG Clarifier', desc: 'Click confirmatory checks to shift candidate probabilities and the 3-Tier Graph live.', icon: Zap },
                { n: '04', title: '3-Tier Confirmatory Roadmap', desc: 'Structured Tier 1 screening labs, Tier 2 targeted gene panels, and Tier 3 Trio WES/WGS.', icon: Scale },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.n} className="bento-span-3" style={{ padding: '16px', borderRadius: 14, background: 'var(--paper-canvas)', border: '1px solid var(--line-hairline)' }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
                      <span className="serif-italic" style={{ fontSize: '1.5rem', color: 'var(--cobalt)' }}>{step.n}</span>
                      <Icon size={16} className="text-muted" />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 4 }}>{step.title}</div>
                    <div className="text-xs text-secondary">{step.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ & Footer ─────────────────────────────────────────── */}
      <section className="bento-section" id="faq" style={{ paddingTop: 24, paddingBottom: 72 }}>
        <div className="landing-wrap">
          <div style={{ maxWidth: 780, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div className="section-kicker">FAQ</div>
              <h2 className="section-h2" style={{ fontSize: '1.9rem' }}>
                Technical <em>Notes</em>
              </h2>
            </div>

            <div className="flex flex-col gap-sm">
              <FaqRow
                q="How fast is the Interactive Diagnostic Clarifier?"
                a="Algorithm 3 executes pure vectorized NumPy conditional entropy over the Top-10 candidates via POST /v1/clarify in milliseconds — zero LLM calls required."
              />
              <FaqRow
                q="Is Neo4j required to run locally?"
                a="Odyssey-Dx V2 connects to Neo4j AuraDB when configured and also ships with a cached OntologyKnowledgeStore across 12,883 diseases and 19,894 HPO terms."
              />
              <FaqRow
                q="Is this a cleared medical diagnostic device?"
                a="No. Odyssey-Dx V2 is an investigational clinical decision-support and research prototype; all findings require qualified clinician and geneticist confirmation."
              />
            </div>

            <div className="flex items-center justify-between flex-wrap gap-sm" style={{ marginTop: 48, paddingTop: 22, borderTop: '1px solid var(--line-hairline)', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              <span>Odyssey-Dx V2 · Bayesian GraphRAG Clinical Studio</span>
              <span>HPO · Orphanet · GA4GH Phenopackets · NCBI E-Utilities</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function FaqRow({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="paper-sheet"
      style={{ padding: '14px 18px', cursor: 'pointer' }}
      onClick={() => setOpen(!open)}
    >
      <div className="flex items-center justify-between gap-md">
        <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--ink-primary)' }}>{q}</span>
        <ChevronDown
          size={16}
          className="text-muted"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 260ms var(--ease-buttery)' }}
        />
      </div>
      <div className={`accordion-wrap${open ? ' open' : ''}`}>
        <div className="accordion-inner">
          <p className="text-sm text-secondary" style={{ paddingTop: 10, marginTop: 10, borderTop: '1px solid var(--line-hairline)' }}>
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}
