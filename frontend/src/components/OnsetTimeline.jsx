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
      <div className="paper-sheet-header" style={{ padding: '12px 18px' }}>
        <div className="flex items-center gap-sm">
          <Clock size={16} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.94rem' }}>
            Age-of-Onset <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.05rem' }}>Timeline</span>
          </span>
        </div>

        <div className="flex items-center gap-xs">
          <span className="tag-pill tag-violet" style={{ textTransform: 'capitalize' }}>
            {patientOnsetBucket ? `Patient: ${patientOnsetBucket}` : 'All Onset Windows'}
          </span>
          {top && (
            <span className={`tag-pill ${top.onset_compatible !== false ? 'tag-emerald' : 'tag-amber'}`}>
              {top.onset_compatible !== false ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
              <span>#1 {top.onset_compatible !== false ? 'Compatible' : 'Onset Mismatch'}</span>
            </span>
          )}
        </div>
      </div>

      <div className="paper-sheet-body" style={{ padding: '12px 18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
          {STAGES.map((st) => {
            const isPatient = patientOnsetBucket === st.key;
            const isDisease = topOnsets.includes(st.key);
            return (
              <div
                key={st.key}
                style={{
                  padding: '9px 10px',
                  borderRadius: 10,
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
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isPatient ? 'var(--cobalt)' : 'var(--ink-primary)' }}>
                  {st.label}
                </div>
                <div className="text-xs text-muted" style={{ fontSize: '0.66rem', marginTop: 2 }}>
                  {isDisease ? 'Orphanet Prior' : isPatient ? 'Selected' : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
