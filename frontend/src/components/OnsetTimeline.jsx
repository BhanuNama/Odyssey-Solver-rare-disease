import { Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

const ONSET_STAGES = [
  { key: 'congenital', label: 'Congenital / Neonatal' },
  { key: 'infancy', label: 'Infancy (< 2y)' },
  { key: 'childhood', label: 'Childhood (2–15y)' },
  { key: 'adolescent', label: 'Adolescent (15–18y)' },
  { key: 'adult', label: 'Adult (18+y)' },
];

export default function OnsetTimeline({
  phenotypes = [],
  patientOnsetBucket = '',
  ranking = [],
}) {
  if (!phenotypes?.length && !patientOnsetBucket) return null;

  const topDisease = ranking?.[0];
  const topOnsets = topDisease?.onset_buckets || [];

  return (
    <div className="section-card animate-fade-in" style={{ borderRadius: 'var(--radius-lg)' }}>
      <div className="section-header" style={{ padding: '10px 18px' }}>
        <div className="section-title">
          <div className="section-title-icon" style={{ width: 28, height: 28 }}>
            <Clock size={15} className="text-primary" />
          </div>
          <span style={{ fontSize: '0.98rem' }}>Age-of-Onset <em>Evolution Strip</em></span>
        </div>

        <div className="flex items-center gap-xs">
          {patientOnsetBucket ? (
            <span className="badge badge-purple" style={{ fontSize: '0.7rem', textTransform: 'capitalize' }}>
              Patient Onset: {patientOnsetBucket}
            </span>
          ) : (
            <span className="badge badge-neutral" style={{ fontSize: '0.7rem' }}>
              Onset Unspecified
            </span>
          )}
          {topDisease && (
            <span
              className={`badge ${topDisease.onset_compatible !== false ? 'badge-green' : 'badge-amber'} flex items-center gap-xs`}
              style={{ fontSize: '0.7rem' }}
            >
              {topDisease.onset_compatible !== false ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
              <span>
                #1 {topDisease.onset_compatible !== false ? 'Onset Compatible' : 'Onset Mismatch'}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="section-body" style={{ padding: '12px 18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
          {ONSET_STAGES.map((stage) => {
            const isPatientStage = patientOnsetBucket === stage.key;
            const isDiseaseStage = topOnsets.includes(stage.key);
            const stagePhenos = phenotypes.filter((p) => !p.negated && p.onset_bucket === stage.key);

            return (
              <div
                key={stage.key}
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: isPatientStage
                    ? '1.5px solid #4F6EF7'
                    : isDiseaseStage
                      ? '1px solid rgba(13, 148, 136, 0.35)'
                      : '1px solid var(--border-subtle)',
                  background: isPatientStage
                    ? 'rgba(79, 110, 247, 0.08)'
                    : isDiseaseStage
                      ? 'rgba(13, 148, 136, 0.04)'
                      : '#ffffff',
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isPatientStage ? '#4F6EF7' : 'var(--text-primary)' }}>
                  {stage.label}
                </div>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {isDiseaseStage ? 'Orphanet Prior Match' : '—'}
                </div>
                {stagePhenos.length > 0 && (
                  <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                    {stagePhenos.slice(0, 2).map((p) => (
                      <span key={p.hpo_id} className="badge badge-teal" style={{ fontSize: '0.6rem', padding: '0 4px' }}>
                        {(p.hpo_label || '').slice(0, 14)}
                      </span>
                    ))}
                    {stagePhenos.length > 2 && (
                      <span className="text-xs text-muted" style={{ fontSize: '0.6rem' }}>
                        +{stagePhenos.length - 2}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
