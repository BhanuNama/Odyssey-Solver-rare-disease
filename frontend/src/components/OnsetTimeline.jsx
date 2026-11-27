import { Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

const STAGES = [
  { key: 'congenital', label: 'Congenital' },
  { key: 'infancy', label: 'Infancy (<2y)' },
  { key: 'childhood', label: 'Childhood (2–15y)' },
  { key: 'adolescent', label: 'Adolescent' },
  { key: 'adult', label: 'Adult (18+y)' },
];

export default function OnsetTimeline({ phenotypes = [], patientOnsetBucket = '', ranking = [] }) {
  if (!phenotypes?.length && !patientOnsetBucket) return null;

  const top = ranking?.[0];
  const topOnsets = top?.onset_buckets || [];

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header" style={{ padding: '12px 16px', flexWrap: 'wrap', gap: 8 }}>
        <div className="flex items-center gap-sm">
          <Clock size={15} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
            Onset <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.0rem' }}>Alignment</span>
          </span>
        </div>

        <div className="flex items-center gap-xs" style={{ flexWrap: 'wrap' }}>
          {patientOnsetBucket && (
            <span className="tag-pill tag-violet" style={{ textTransform: 'capitalize', fontSize: '0.62rem' }}>
              {patientOnsetBucket}
            </span>
          )}
          {top && (
            <span className={`tag-pill ${top.onset_compatible !== false ? 'tag-emerald' : 'tag-amber'}`} style={{ fontSize: '0.62rem' }}>
              {top.onset_compatible !== false ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
              <span>{top.onset_compatible !== false ? 'Match' : 'Mismatch'}</span>
            </span>
          )}
        </div>
      </div>

      <div className="paper-sheet-body" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {STAGES.map((st) => {
            const isPatient = patientOnsetBucket === st.key;
            const isDisease = topOnsets.includes(st.key);
            const active = isPatient || isDisease;
            return (
              <div
                key={st.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '7px 10px',
                  borderRadius: 9,
                  border: isPatient
                    ? '1.5px solid var(--cobalt)'
                    : isDisease
                      ? '1px solid var(--emerald-ring)'
                      : '1px solid var(--line-hairline)',
                  background: isPatient
                    ? 'var(--paper-tint-cobalt)'
                    : isDisease
                      ? 'var(--paper-tint-emerald)'
                      : '#ffffff',
                }}
              >
                <div className="flex items-center gap-xs">
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: isPatient ? 'var(--cobalt)' : isDisease ? 'var(--emerald)' : 'var(--line-strong)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '0.75rem', fontWeight: active ? 700 : 500, color: isPatient ? 'var(--cobalt)' : active ? 'var(--ink-primary)' : 'var(--ink-muted)' }}>
                    {st.label}
                  </span>
                </div>
                <span className="mono text-xs" style={{ fontSize: '0.62rem', color: isPatient ? 'var(--cobalt)' : isDisease ? 'var(--emerald)' : 'var(--ink-faint)', fontWeight: 700 }}>
                  {isPatient && isDisease ? 'BOTH' : isPatient ? 'PATIENT' : isDisease ? 'PRIOR' : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
