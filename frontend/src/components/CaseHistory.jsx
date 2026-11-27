import { Trash2, ChevronRight, FolderOpen, FileText } from 'lucide-react';

export default function CaseHistory({ cases, onSelect, activeId, onClear }) {
  if (!cases?.length) {
    return (
      <div style={{ padding: '24px 0', textAlign: 'center' }}>
        <FolderOpen size={24} className="text-muted" style={{ margin: '0 auto 8px' }} />
        <p className="text-xs text-muted">No saved clinical dossiers yet</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
        <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Recent Dossiers
        </span>
        <button className="btn-ink btn-ink-ghost btn-sm" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={onClear}>
          <Trash2 size={11} />
          <span>Clear</span>
        </button>
      </div>

      <div className="flex flex-col gap-xs">
        {cases.map((c) => {
          const time = new Date(c.timestamp);
          const timeStr = `${time.getHours().toString().padStart(2, '0')}:${time.getMinutes().toString().padStart(2, '0')}`;
          const isActive = c.id === activeId;
          return (
            <div
              key={c.id}
              onClick={() => onSelect(c)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 10px',
                borderRadius: 10,
                background: isActive ? '#ffffff' : 'transparent',
                border: isActive ? '1px solid rgba(37, 78, 219, 0.3)' : '1px solid transparent',
                cursor: 'pointer',
                transition: 'all 180ms ease',
              }}
            >
              <div style={{ width: 28, height: 28, borderRadius: 7, background: 'var(--cobalt-soft)', color: 'var(--cobalt)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FileText size={13} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.topDiagnosis || 'Case Dossier'}
                </div>
                <div className="text-xs text-muted" style={{ fontSize: '0.68rem' }}>
                  {c.phenotypeCount} phenotypes &bull; {timeStr}
                </div>
              </div>
              <ChevronRight size={13} className="text-muted" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
