import { useState } from 'react';
import { HelpCircle, Check, X, SkipForward, Zap, Sparkles } from 'lucide-react';

export default function ClarifierPanel({ questions = [], onAnswer, latencyMs = null }) {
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
    <div className="paper-sheet anim-sheet" style={{ borderColor: 'rgba(37, 78, 219, 0.24)', background: 'linear-gradient(180deg, #fdfcf9 0%, #f4f6fc 100%)' }}>
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <HelpCircle size={17} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
            Diagnostic <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.08rem' }}>Clarifier</span>
          </span>
        </div>
        <span className="tag-pill tag-cobalt mono" style={{ fontSize: '0.67rem' }}>
          <Zap size={10} />
          <span>{latencyMs !== null ? `${latencyMs} ms · Zero-LLM` : 'Shannon IG'}</span>
        </span>
      </div>

      <div className="paper-sheet-body stagger-rows flex flex-col gap-sm">
        <p className="text-xs text-secondary">
          Click <strong>Yes / No / Skip</strong> to recompute Bayesian probabilities &amp; the Knowledge Graph live without calling an LLM:
        </p>

        {(!questions || questions.length === 0) ? (
          <div className="text-xs text-muted" style={{ padding: '12px 0', textAlign: 'center' }}>
            No remaining high-gain splits — differential posterior converged.
          </div>
        ) : (
          questions.map((q) => {
            const isBusy = busyId === q.hpo_id;
            return (
              <div key={q.hpo_id} className="clarify-card">
                <div className="flex items-center justify-between gap-sm" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.3 }}>
                      {q.question}
                    </div>
                    <div className="mono text-xs text-muted" style={{ marginTop: 2, fontSize: '0.68rem' }}>
                      {q.hpo_id} &bull; P(present) {(Number(q.p_present || 0) * 100).toFixed(0)}%
                    </div>
                  </div>
                  <span className="tag-pill tag-emerald mono" style={{ fontSize: '0.65rem' }}>
                    <Sparkles size={9} />
                    <span>+{Number(q.info_gain || 0).toFixed(2)}b</span>
                  </span>
                </div>

                {q.splits_diseases?.length > 0 && (
                  <div className="text-xs text-secondary" style={{ fontSize: '0.73rem' }}>
                    Differentiates: <strong>{q.splits_diseases.slice(0, 2).join(', ')}</strong>
                  </div>
                )}

                <div className="flex gap-xs">
                  <button type="button" disabled={isBusy} onClick={() => handleClick(q, 'yes')} className="clarify-btn yes">
                    <Check size={12} />
                    <span>Yes</span>
                  </button>
                  <button type="button" disabled={isBusy} onClick={() => handleClick(q, 'no')} className="clarify-btn no">
                    <X size={12} />
                    <span>No</span>
                  </button>
                  <button type="button" disabled={isBusy} onClick={() => handleClick(q, 'skip')} className="clarify-btn skip">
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
