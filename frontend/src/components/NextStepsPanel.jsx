import { useState } from 'react';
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
  const [tierTab, setTierTab] = useState('tier1');
  if (!nextSteps) return null;
  const roadmap = nextSteps.testing_roadmap;

  const tiers = roadmap
    ? [
        { key: 'tier1', short: 'T1 Labs', icon: FlaskConical, title: 'Tier 1 · Rapid Screening Labs', tag: 'Low Cost · Immediate', tagClass: 'tag-emerald', items: roadmap.tier1_screening },
        { key: 'tier2', short: 'T2 Panel', icon: Dna, title: 'Tier 2 · Targeted Gene Panel', tag: 'Molecular Confirm', tagClass: 'tag-cobalt', items: roadmap.tier2_gene_panel },
        { key: 'tier3', short: 'T3 WES/WGS', icon: Layers, title: 'Tier 3 · Trio WES / WGS', tag: 'Escalation Path', tagClass: 'tag-violet', items: roadmap.tier3_exome },
      ].filter((t) => t.items?.length)
    : [];

  const activeTier = tiers.find((t) => t.key === tierTab) || tiers[0];

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header" style={{ padding: '12px 16px' }}>
        <div className="flex items-center gap-sm">
          <Compass size={16} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
            Testing <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.02rem' }}>Roadmap</span>
          </span>
        </div>
        <span className="tag-pill tag-paper" style={{ fontSize: '0.62rem' }}>Cost-vs-Yield</span>
      </div>

      <div className="paper-sheet-body flex flex-col gap-md" style={{ padding: '12px 16px' }}>
        {tiers.length > 0 && activeTier && (
          <div className="flex flex-col gap-sm">
            <div className="segmented-bar" style={{ width: '100%', display: 'grid', gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}>
              {tiers.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTierTab(t.key)}
                  className={`seg-btn ${activeTier.key === t.key ? 'active' : ''}`}
                  style={{ fontSize: '0.72rem', padding: '5px 8px', textAlign: 'center' }}
                >
                  {t.short}
                </button>
              ))}
            </div>
            <TierBlock
              icon={activeTier.icon}
              title={activeTier.title}
              tag={activeTier.tag}
              tagClass={activeTier.tagClass}
              items={activeTier.items}
            />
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
