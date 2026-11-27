import { ClipboardList, CheckCircle2, XCircle, Clock } from 'lucide-react';

export default function PhenotypePanel({ phenotypes = [] }) {
  if (!phenotypes || phenotypes.length === 0) return null;

  const present = phenotypes.filter((p) => !p.negated);
  const absent = phenotypes.filter((p) => p.negated);

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <ClipboardList size={16} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
            Grounded <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.08rem' }}>HPO Phenotypes</span>
          </span>
        </div>

        <div className="flex items-center gap-xs">
          <span className="tag-pill tag-emerald">
            <CheckCircle2 size={11} />
            <span>{present.length} Present</span>
          </span>
          {absent.length > 0 && (
            <span className="tag-pill tag-crimson">
              <XCircle size={11} />
              <span>{absent.length} Excluded</span>
            </span>
          )}
        </div>
      </div>

      <div className="paper-sheet-body" style={{ padding: '14px 18px' }}>
        <div className="flex flex-wrap gap-sm">
          {phenotypes.map((p, idx) => {
            const isNeg = p.negated;
            return (
              <div
                key={`${p.hpo_id}-${idx}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 11px',
                  borderRadius: 'var(--r-pill)',
                  background: isNeg ? 'var(--paper-tint-crimson)' : 'var(--paper-elevated)',
                  border: isNeg ? '1px solid rgba(196, 52, 52, 0.22)' : '1px solid var(--line-hairline)',
                  boxShadow: '0 1px 2px rgba(18, 21, 28, 0.03)',
                }}
                title={p.text}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: isNeg ? 'var(--crimson)' : 'var(--emerald)',
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: isNeg ? 'var(--ink-secondary)' : 'var(--ink-primary)',
                    textDecoration: isNeg ? 'line-through' : 'none',
                  }}
                >
                  {p.hpo_label || p.text}
                </span>
                <span className="mono text-xs" style={{ fontSize: '0.67rem', color: isNeg ? 'var(--crimson)' : 'var(--emerald)', fontWeight: 700 }}>
                  {isNeg ? 'ABSENT' : p.hpo_id}
                </span>
                {p.onset && (
                  <span className="tag-pill tag-paper" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                    <Clock size={9} />
                    <span>{p.onset}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
