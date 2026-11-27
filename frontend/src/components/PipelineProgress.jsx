import {
  FileText,
  Database,
  Users,
  Scale,
  Trophy,
  Compass,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { PIPELINE_STAGES } from '../utils/constants';

const ICON_MAP = {
  FileText,
  Database,
  Users,
  Scale,
  Trophy,
  Compass,
};

export default function PipelineProgress({ currentStage, completedStages, status, elapsed }) {
  if (status === 'idle') return null;

  const getStageStatus = (key) => {
    if (status === 'error' && currentStage === key) return 'error';
    if (currentStage === key && status === 'running') return 'active';
    if (completedStages.includes(key)) return 'complete';
    return 'pending';
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div className="paper-sheet anim-sheet" style={{ marginTop: 16 }}>
      <div className="paper-sheet-body" style={{ padding: '14px 20px' }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <div className="flex items-center gap-sm">
            {status === 'running' ? (
              <Loader2 size={15} className="anim-spin text-primary" />
            ) : status === 'complete' ? (
              <Check size={15} style={{ color: 'var(--emerald)' }} />
            ) : (
              <AlertCircle size={15} style={{ color: 'var(--crimson)' }} />
            )}
            <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>
              {status === 'running'
                ? 'Diagnostic Reasoning Pipeline Active'
                : status === 'complete'
                  ? 'Pipeline Synthesized'
                  : 'Pipeline Halted'}
            </span>
          </div>

          <div className="flex items-center gap-sm">
            <span className="mono text-xs text-muted">{formatTime(elapsed)}</span>
            {status === 'complete' && <span className="tag-pill tag-emerald">Complete</span>}
            {status === 'running' && <span className="tag-pill tag-cobalt">Streaming</span>}
            {status === 'error' && <span className="tag-pill tag-crimson">Error</span>}
          </div>
        </div>

        <div className="pipeline-rail">
          {PIPELINE_STAGES.map((stage, idx) => {
            const st = getStageStatus(stage.key);
            const Icon = ICON_MAP[stage.iconName] || FileText;
            return (
              <div className="rail-step" key={stage.key}>
                <div className="rail-node">
                  <div className={`rail-dot ${st}`}>
                    {st === 'complete' ? (
                      <Check size={15} strokeWidth={2.5} />
                    ) : st === 'error' ? (
                      <AlertCircle size={15} />
                    ) : st === 'active' ? (
                      <Loader2 size={15} className="anim-spin" />
                    ) : (
                      <Icon size={15} />
                    )}
                  </div>
                  <span
                    className="text-xs"
                    style={{
                      fontWeight: st === 'active' || st === 'complete' ? 700 : 500,
                      color: st === 'active' ? 'var(--cobalt)' : st === 'complete' ? 'var(--ink-primary)' : 'var(--ink-muted)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {stage.label}
                  </span>
                </div>
                {idx < PIPELINE_STAGES.length - 1 && (
                  <div className={`rail-beam ${st === 'complete' ? 'done' : st === 'active' ? 'active' : ''}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
