import {
  Compass,
  Search,
  HelpCircle,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  Stethoscope,
  FlaskConical,
  Dna,
  Layers,
} from 'lucide-react';

export default function NextStepsPanel({ nextSteps }) {
  if (!nextSteps) return null;
  const roadmap = nextSteps.testing_roadmap;

  return (
    <div className="section-card animate-fade-in" style={{ borderRadius: 'var(--radius-lg)' }}>
      <div className="section-header">
        <div className="section-title">
          <div className="section-title-icon">
            <Compass size={18} className="text-primary" />
          </div>
          <span>Confirmatory <em>Testing Roadmap</em></span>
        </div>
        <span className="badge badge-primary-subtle flex items-center gap-xs">
          <Stethoscope size={12} />
          <span>Cost-vs-Yield</span>
        </span>
      </div>

      <div className="section-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
        {/* 3-Tier Cost-vs-Yield Testing Roadmap */}
        {roadmap && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <RoadmapTier
              icon={FlaskConical}
              tier="Tier 1 · Rapid Screening Labs & Exams"
              badge="Low Cost · High Immediate Yield"
              badgeClass="badge-green"
              items={roadmap.tier1_screening}
            />
            <RoadmapTier
              icon={Dna}
              tier="Tier 2 · Targeted Gene Panel Sequencing"
              badge="Focused Molecular Confirmation"
              badgeClass="badge-primary-subtle"
              items={roadmap.tier2_gene_panel}
            />
            <RoadmapTier
              icon={Layers}
              tier="Tier 3 · Trio Whole-Exome / Genome (WES/WGS)"
              badge="Escalation if Tier 1/2 Negative"
              badgeClass="badge-purple"
              items={roadmap.tier3_exome}
            />
            {roadmap.onset_summary && (
              <div className="text-xs text-muted" style={{ fontStyle: 'italic' }}>
                {roadmap.onset_summary}
              </div>
            )}
          </div>
        )}

        {/* Recommended Differentiating Phenotypes */}
        {nextSteps.examine_next?.length > 0 && (
          <div>
            <div className="flex items-center gap-xs" style={{ marginBottom: 6 }}>
              <Search size={14} className="text-primary" />
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Differentiating Clinical Signs to Check
              </span>
            </div>
            <div className="flex flex-col gap-xs">
              {nextSteps.examine_next.slice(0, 5).map((item, i) => (
                <div
                  key={i}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '7px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <ArrowRight size={13} className="text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Unexplained Findings */}
        {nextSteps.still_unexplained?.length > 0 && (
          <div>
            <div className="flex items-center gap-xs" style={{ marginBottom: 6 }}>
              <HelpCircle size={14} className="text-amber-600" />
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
                Unexplained Findings ({nextSteps.still_unexplained.length})
              </span>
            </div>
            <div className="flex flex-col gap-xs">
              {nextSteps.still_unexplained.map((item, i) => (
                <div
                  key={i}
                  style={{
                    background: '#fffbeb',
                    border: '1px solid rgba(217, 119, 6, 0.25)',
                    borderRadius: 'var(--radius-md)',
                    padding: '7px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: '#92400e',
                  }}
                >
                  <AlertTriangle size={14} className="text-amber-600 flex-shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {nextSteps.note && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '10px 14px',
              background: 'rgba(240, 244, 255, 0.8)',
              border: '1px solid rgba(79, 110, 247, 0.2)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.4,
            }}
          >
            <ShieldAlert size={16} className="text-primary flex-shrink-0" style={{ marginTop: 2 }} />
            <div>
              <strong>Clinical Advisory:</strong> {nextSteps.note}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RoadmapTier({ icon: Icon, tier, badge, badgeClass, items = [] }) {
  if (!items?.length) return null;
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: '10px 12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
        <div className="flex items-center gap-xs" style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>
          <Icon size={14} className="text-primary" />
          <span>{tier}</span>
        </div>
        <span className={`badge ${badgeClass}`} style={{ fontSize: '0.62rem' }}>
          {badge}
        </span>
      </div>
      <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
