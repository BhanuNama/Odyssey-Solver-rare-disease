import { ClipboardList, CheckCircle2, XCircle, Clock } from 'lucide-react';

export default function PhenotypePanel({ phenotypes = [] }) {
  if (!phenotypes || phenotypes.length === 0) return null;

  const present = phenotypes.filter((p) => !p.negated);
  const absent = phenotypes.filter((p) => p.negated);

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header" style={{ padding: '12px 16px', flexWrap: 'wrap', gap: 8 }}>
        <div className="flex items-center gap-sm">
          <ClipboardList size={15} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
            Patient <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.0rem' }}>Evidence</span>
          </span>
        </div>

        <div className="flex items-center gap-xs" style={{ flexWrap: 'wrap' }}>
          <span className="tag-pill tag-emerald" style={{ fontSize: '0.62rem' }}>
            <CheckCircle2 size={10} />
            <span>{present.length}</span>
          </span>
          {absent.length > 0 && (
            <span className="tag-pill tag-crimson" style={{ fontSize: '0.62rem' }}>
              <XCircle size={10} />
              <span>{absent.length} Excl.</span>
            </span>
          )}
        </div>
      </div>

      <div className="paper-sheet-body" style={{ padding: '10px 14px', maxHeight: 420, overflowY: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {phenotypes.map((p, idx) => {
            const isNeg = p.negated;
            return (
              <div
                key={`${p.hpo_id}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '7px 10px',
                  borderRadius: 10,
                  background: isNeg ? 'var(--paper-tint-crimson)' : '#ffffff',
                  border: isNeg ? '1px solid rgba(196, 52, 52, 0.22)' : '1px solid var(--line-hairline)',
                }}
                title={p.text}
              >
                <div className="flex items-start gap-xs" style={{ minWidth: 0 }}>
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: isNeg ? 'var(--crimson)' : 'var(--emerald)',
                      flexShrink: 0,
                      marginTop: 6,
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.77rem',
                        fontWeight: 600,
                        lineHeight: 1.35,
                        color: isNeg ? 'var(--ink-secondary)' : 'var(--ink-primary)',
                        textDecoration: isNeg ? 'line-through' : 'none',
                      }}
                    >
                      {p.hpo_label || p.text}
                    </div>
                    {p.onset && (
                      <span className="inline-flex items-center gap-xs text-xs text-muted" style={{ fontSize: '0.64rem', marginTop: 2 }}>
                        <Clock size={9} />
                        <span>{p.onset}</span>
                      </span>
                    )}
                  </div>
                </div>
                <span className="mono text-xs" style={{ fontSize: '0.63rem', color: isNeg ? 'var(--crimson)' : 'var(--emerald)', fontWeight: 700, flexShrink: 0, marginTop: 2 }}>
                  {isNeg ? 'ABSENT' : p.hpo_id}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
