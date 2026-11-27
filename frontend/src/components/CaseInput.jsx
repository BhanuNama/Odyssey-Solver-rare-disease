import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Play,
  X,
  Upload,
  Clock,
  Zap,
} from 'lucide-react';
import { FALLBACK_VIGNETTES, ONSET_OPTIONS } from '../utils/constants';
import { fetchVignettes, parsePhenopacketFile } from '../utils/api';

export default function CaseInput({
  onSubmit,
  isRunning,
  onCancel,
  notes: externalNotes,
  onNotesChange,
  onsetFilter,
  onOnsetFilterChange,
}) {
  const [internalNotes, setInternalNotes] = useState('');
  const [vignettes, setVignettes] = useState(FALLBACK_VIGNETTES);
  const [importStatus, setImportStatus] = useState('');
  const fileInputRef = useRef(null);

  const notes = externalNotes !== undefined ? externalNotes : internalNotes;
  const setNotes = (val) => {
    if (onNotesChange) onNotesChange(val);
    else setInternalNotes(val);
  };

  useEffect(() => {
    fetchVignettes()
      .then((res) => {
        if (res?.vignettes?.length) setVignettes(res.vignettes);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = () => {
    if (notes.trim() && !isRunning) {
      onSubmit(notes.trim(), { onsetFilter });
    }
  };

  const handleVignetteClick = (v) => {
    if (isRunning) return;
    setNotes(v.notes);
    if (onOnsetFilterChange) onOnsetFilterChange(v.onset_bucket || '');
    setImportStatus(`Loaded vignette: ${v.title}`);
    onSubmit(v.notes, { phenotypes: v.phenotypes, onsetFilter: v.onset_bucket || '' });
  };

  const handlePhenopacketUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = await parsePhenopacketFile(json);
      setNotes(parsed.summary_text || `Phenopacket ${parsed.id}`);
      if (onOnsetFilterChange && parsed.onset_bucket) {
        onOnsetFilterChange(parsed.onset_bucket);
      }
      setImportStatus(`Imported GA4GH Phenopacket: ${parsed.id} (${parsed.present_ids.length} HPO terms)`);
      onSubmit(parsed.summary_text, {
        phenotypes: parsed.phenotypes,
        onsetFilter: parsed.onset_bucket || onsetFilter || '',
      });
    } catch (err) {
      setImportStatus(`Phenopacket import error: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleSubmit();
    }
  };

  return (
    <div className="glass-card elevated">
      <div className="flex items-center justify-between mb-md" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div className="flex items-center gap-xs">
            <FileText size={18} className="text-primary" />
            <h3 className="card-section-title">
              Patient Clinical <em>Notes &amp; Phenopackets</em>
            </h3>
          </div>
          <p className="text-sm text-secondary" style={{ marginTop: 2 }}>
            Paste clinical notes, import a GA4GH <code>.phenopacket.json</code>, or launch a 1-click vignette below
          </p>
        </div>

        <div className="flex items-center gap-sm" style={{ flexWrap: 'wrap' }}>
          {/* Age of Onset Filter */}
          <div className="flex items-center gap-xs" style={{ background: '#f8fafc', padding: '4px 8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <Clock size={13} className="text-primary" />
            <select
              aria-label="Age of Onset Filter"
              value={onsetFilter || ''}
              onChange={(e) => onOnsetFilterChange?.(e.target.value)}
              disabled={isRunning}
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              {ONSET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* GA4GH Phenopacket Import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.phenopacket.json"
            onChange={handlePhenopacketUpload}
            style={{ display: 'none' }}
          />
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            title="Import GA4GH Phenopacket v2 JSON"
          >
            <Upload size={14} style={{ marginRight: 6 }} />
            <span>Import .phenopacket.json</span>
          </button>
        </div>
      </div>

      {/* Zero-Login 1-Click Clinical Vignettes */}
      <div style={{ marginBottom: 12 }}>
        <div className="text-xs font-semibold text-muted uppercase tracking-wider flex items-center gap-xs" style={{ marginBottom: 6 }}>
          <Zap size={11} className="text-primary" />
          <span>1-Click Anonymized Clinical Vignettes</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
          {vignettes.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => handleVignetteClick(v)}
              disabled={isRunning}
              style={{
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(248, 250, 255, 0.9)',
                cursor: isRunning ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                {v.title}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--accent-primary)', fontWeight: 600, marginTop: 2 }}>
                {v.subtitle}
              </div>
            </button>
          ))}
        </div>
      </div>

      {importStatus && (
        <div className="text-xs" style={{ marginBottom: 8, color: 'var(--accent-teal)', fontWeight: 600 }}>
          {importStatus}
        </div>
      )}

      <textarea
        className="textarea"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Enter patient clinical notes here, or select a 1-click vignette above..."
        disabled={isRunning}
        rows={5}
      />

      <div className="flex items-center justify-between" style={{ marginTop: 'var(--space-md)' }}>
        <div className="flex items-center gap-md">
          <span className="text-xs text-muted">{notes.length} characters</span>
          <span className="text-xs text-muted flex items-center gap-xs">
            <kbd className="kbd-shortcut">Ctrl</kbd> + <kbd className="kbd-shortcut">Enter</kbd> to run
          </span>
        </div>

        <div className="flex gap-sm">
          {isRunning ? (
            <button className="btn btn-secondary" onClick={onCancel}>
              <X size={16} style={{ marginRight: 6 }} />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              className="btn btn-primary btn-lg"
              onClick={handleSubmit}
              disabled={!notes.trim()}
            >
              <Play size={16} fill="currentColor" style={{ marginRight: 6 }} />
              <span>Analyze Case</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
