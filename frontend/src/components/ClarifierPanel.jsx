import { useState } from 'react';
import {
  HelpCircle,
  Check,
  X,
  SkipForward,
  Zap,
  Sparkles,
} from 'lucide-react';

export default function ClarifierPanel({
  questions = [],
  onAnswer,
  latencyMs = null,
}) {
  const [busyId, setBusyId] = useState(null);

  const handleClick = async (q, answer) => {
    if (busyId) return;
    setBusyId(q.hpo_id);
    try {
      await onAnswer(q, answer);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="section-card animate-fade-in"
      style={{
        borderRadius: 'var(--radius-lg)',
        border: '1.5px solid rgba(79, 110, 247, 0.25)',
        background: 'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(242,246,255,0.85) 100%)',
      }}
    >
      <div className="section-header" style={{ padding: '12px 16px' }}>
        <div className="section-title">
          <div className="section-title-icon">
            <HelpCircle size={17} className="text-primary" />
          </div>
          <span>Diagnostic <em>Clarifier</em></span>
        </div>
        <span className="badge badge-primary-subtle flex items-center gap-xs" style={{ fontSize: '0.68rem' }}>
          <Zap size={10} />
          <span>{latencyMs !== null ? `${latencyMs} ms · Zero-LLM` : 'Shannon IG'}</span>
        </span>
      </div>

      <div className="section-body stagger" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="text-xs text-secondary" style={{ lineHeight: 1.45 }}>
          Top clarifying checks ranked by Shannon Information Gain to separate leading differential candidates live:
        </p>

        {(!questions || questions.length === 0) ? (
          <div className="text-xs text-muted" style={{ padding: '12px 0', textAlign: 'center' }}>
            No remaining high-gain clarifying questions — differential posterior has converged.
          </div>
        ) : (
          questions.map((q) => {
            const isBusy = busyId === q.hpo_id;
            return (
              <div key={q.hpo_id} className="clarifier-question-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                      {q.question}
                    </div>
                    <div className="text-xs text-muted font-mono" style={{ marginTop: 2 }}>
                      {q.hpo_id} &bull; P(present) {(Number(q.p_present || 0) * 100).toFixed(0)}%
                    </div>
                  </div>
                  <span className="badge badge-teal flex items-center gap-xs" style={{ fontSize: '0.65rem', flexShrink: 0 }}>
                    <Sparkles size={9} />
                    <span>+{Number(q.info_gain || 0).toFixed(2)} bits</span>
                  </span>
                </div>

                {q.splits_diseases?.length > 0 && (
                  <div className="text-xs text-secondary" style={{ fontSize: '0.72rem' }}>
                    Supports: <strong>{q.splits_diseases.slice(0, 2).join(', ')}</strong>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleClick(q, 'yes')}
                    className="badge badge-green clarifier-pill flex items-center gap-xs"
                    style={{ border: '1px solid rgba(22, 163, 74, 0.28)', padding: '5px 12px', fontSize: '0.73rem', fontWeight: 700 }}
                  >
                    <Check size={12} />
                    <span>Yes</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleClick(q, 'no')}
                    className="badge badge-red clarifier-pill flex items-center gap-xs"
                    style={{ border: '1px solid rgba(220, 38, 38, 0.28)', padding: '5px 12px', fontSize: '0.73rem', fontWeight: 700 }}
                  >
                    <X size={12} />
                    <span>No</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleClick(q, 'skip')}
                    className="badge badge-neutral clarifier-pill flex items-center gap-xs"
                    style={{ border: '1px solid var(--border-subtle)', padding: '5px 12px', fontSize: '0.73rem' }}
                  >
                    <SkipForward size={11} />
                    <span>Skip</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
