import {
  Compass,
  FlaskConical,
  Dna,
  Layers,
  Search,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export default function NextStepsPanel({ nextSteps }) {
  if (!nextSteps) return null;
  const roadmap = nextSteps.testing_roadmap;

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <Compass size={17} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
            Confirmatory <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.08rem' }}>Testing Roadmap</span>
          </span>
        </div>
        <span className="tag-pill tag-paper">Cost-vs-Yield</span>
      </div>

      <div className="paper-sheet-body flex flex-col gap-md">
        {roadmap && (
          <div className="flex flex-col gap-sm">
            <TierBlock icon={FlaskConical} title="Tier 1 · Rapid Screening Labs" tag="Low Cost · Immediate" tagClass="tag-emerald" items={roadmap.tier1_screening} />
            <TierBlock icon={Dna} title="Tier 2 · Targeted Gene Panel" tag="Molecular Confirmation" tagClass="tag-cobalt" items={roadmap.tier2_gene_panel} />
            <TierBlock icon={Layers} title="Tier 3 · Trio WES / WGS" tag="Escalation Path" tagClass="tag-violet" items={roadmap.tier3_exome} />
          </div>
        )}

        {nextSteps.examine_next?.length > 0 && (
          <div>
            <div className="flex items-center gap-xs text-xs text-primary" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
              <Search size={12} />
              <span>Differentiating Clinical Signs</span>
            </div>
            <div className="flex flex-col gap-xs">
              {nextSteps.examine_next.slice(0, 4).map((item, i) => (
                <div key={i} style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 10, padding: '8px 11px', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 600 }}>
                  <ArrowRight size={13} className="text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {nextSteps.still_unexplained?.length > 0 && (
          <div>
            <div className="flex items-center gap-xs text-xs" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6, color: 'var(--amber)' }}>
              <AlertTriangle size={12} />
              <span>Unexplained Findings ({nextSteps.still_unexplained.length})</span>
            </div>
            <div className="flex flex-wrap gap-xs">
              {nextSteps.still_unexplained.map((item, i) => (
                <span key={i} className="tag-pill tag-amber">{item}</span>
              ))}
            </div>
          </div>
        )}

        {nextSteps.note && (
          <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--paper-tint-cobalt)', border: '1px solid rgba(37, 78, 219, 0.16)', display: 'flex', gap: 8, fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
            <ShieldAlert size={15} className="text-primary" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{nextSteps.note}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function TierBlock({ icon: Icon, title, tag, tagClass, items = [] }) {
  if (!items?.length) return null;
  return (
    <div style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 12, padding: '11px 13px' }}>
      <div className="flex items-center justify-between gap-xs" style={{ marginBottom: 6 }}>
        <div className="flex items-center gap-xs" style={{ fontWeight: 700, fontSize: '0.8rem' }}>
          <Icon size={14} className="text-primary" />
          <span>{title}</span>
        </div>
        <span className={`tag-pill ${tagClass}`} style={{ fontSize: '0.62rem', padding: '1px 7px' }}>{tag}</span>
      </div>
      <ul style={{ paddingLeft: '1.1rem', margin: 0, fontSize: '0.77rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {items.map((it, idx) => <li key={idx}>{it}</li>)}
      </ul>
    </div>
  );
}
