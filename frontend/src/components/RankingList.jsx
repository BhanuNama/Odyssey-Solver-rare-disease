import { Sparkles, Dna, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import RankingCard from './RankingCard';

export default function RankingList({ ranking }) {
  if (!ranking || ranking.length === 0) return null;

  const top = ranking[0];
  const rest = ranking.slice(1);
  const topPct = Math.round((top.bayesian_posterior || 0) * 100);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (Math.max(4, topPct) / 100) * circumference;

  return (
    <div className="flex flex-col gap-md">
      {/* #1 LEADING HYPOTHESIS HERO SPOTLIGHT */}
      <div className="spotlight-hero">
        <div className="flex items-center justify-between gap-md" style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="flex items-center flex-wrap gap-xs" style={{ marginBottom: 8 }}>
              <span className="tag-pill" style={{ background: 'rgba(96, 165, 250, 0.2)', color: '#bfdbfe', borderColor: 'rgba(96, 165, 250, 0.35)', fontSize: '0.66rem' }}>
                <Sparkles size={10} />
                <span>RANK #1 · LEADING HYPOTHESIS</span>
              </span>
              <span className="tag-pill mono" style={{ background: 'rgba(255,255,255,0.1)', color: '#e2e8f0', borderColor: 'rgba(255,255,255,0.18)', fontSize: '0.66rem' }}>
                {top.id}
              </span>
              {top.genes?.slice(0, 3).map((g) => (
                <span key={g} className="tag-pill mono" style={{ background: 'rgba(167, 139, 250, 0.2)', color: '#ddd6fe', borderColor: 'rgba(167, 139, 250, 0.35)', fontSize: '0.66rem' }}>
                  <Dna size={10} />
                  <span>{g}</span>
                </span>
              ))}
            </div>

            <h2 style={{ fontSize: 'clamp(1.25rem, 2.2vw, 1.6rem)', fontWeight: 800, color: '#ffffff', lineHeight: 1.18, letterSpacing: '-0.02em' }}>
              {top.name}
            </h2>

            <div className="flex items-center flex-wrap gap-sm" style={{ marginTop: 10, fontSize: '0.76rem', color: '#cbd5e1' }}>
              <span className="flex items-center gap-xs">
                <CheckCircle2 size={12} style={{ color: '#34d399' }} />
                <span>{top.matched_hpo?.length || 0} Matched HPO</span>
              </span>
              <span>&bull;</span>
              <span className="mono">MICA {Number(top.mica_score || 0).toFixed(2)}</span>
              <span>&bull;</span>
              <span className="mono">Composite {(top.final_score || 0).toFixed(3)}</span>
              {top.verified_citations?.length > 0 && (
                <>
                  <span>&bull;</span>
                  <span className="flex items-center gap-xs" style={{ color: '#6ee7b7' }}>
                    <ShieldCheck size={12} />
                    <span>{top.verified_citations.length} Verified Citations</span>
                  </span>
                </>
              )}
            </div>

            {top.open_objections?.length > 0 && (
              <div className="flex items-center gap-xs" style={{ marginTop: 10, fontSize: '0.74rem', color: '#fde68a' }}>
                <AlertTriangle size={13} />
                <span>{top.open_objections[0]}</span>
              </div>
            )}
          </div>

          {/* Animated SVG Posterior Ring */}
          <div style={{ position: 'relative', width: 86, height: 86, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="86" height="86" className="posterior-ring-svg">
              <circle cx="43" cy="43" r={radius} stroke="rgba(255,255,255,0.14)" strokeWidth="6" fill="none" />
              <circle
                cx="43"
                cy="43"
                r={radius}
                stroke="#34d399"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="posterior-ring-progress"
              />
            </svg>
            <div style={{ position: 'absolute', textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '1.12rem', fontWeight: 800, color: '#ffffff', lineHeight: 1 }}>
                {topPct}%
              </div>
              <div style={{ fontSize: '0.58rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, marginTop: 2 }}>
                Post.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FULL INTERACTIVE RANKED CANDIDATES (EXPANDABLE DOSSIERS) */}
      <div className="paper-sheet anim-sheet">
        <div className="paper-sheet-header" style={{ padding: '12px 18px' }}>
          <span style={{ fontWeight: 800, fontSize: '0.94rem' }}>
            Differential <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.05rem' }}>Candidates</span>
          </span>
          <span className="tag-pill tag-paper mono" style={{ fontSize: '0.67rem' }}>
            {ranking.length} Ranked
          </span>
        </div>

        <div className="paper-sheet-body stagger-rows flex flex-col gap-sm" style={{ padding: '14px 16px' }}>
          <RankingCard key={top.id} disease={top} rank={1} />
          {rest.map((disease, idx) => (
            <RankingCard key={disease.id} disease={disease} rank={idx + 2} />
          ))}
        </div>
      </div>
    </div>
  );
}
