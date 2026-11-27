import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Play,
  X,
  Upload,
  Clock,
  Zap,
  Activity,
  Eye,
  Heart,
  Brain,
} from 'lucide-react';
import { FALLBACK_VIGNETTES, ONSET_OPTIONS } from '../utils/constants';
import { fetchVignettes, parsePhenopacketFile } from '../utils/api';

const VIGNETTE_ICONS = [Activity, Eye, Heart, Brain];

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
  const [selectedVignetteId, setSelectedVignetteId] = useState(null);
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
    setSelectedVignetteId(v.id);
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
      setSelectedVignetteId(null);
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
    <div className="glass-card elevated animate-fade-in">
      <div className="flex items-center justify-between mb-md" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div className="flex items-center gap-xs">
            <FileText size={18} className="text-primary" />
            <h3 className="card-section-title">
              Patient Clinical <em>Notes &amp; Phenopackets</em>
            </h3>
          </div>
          <p className="text-sm text-secondary" style={{ marginTop: 2 }}>
            Enter clinical findings, import a GA4GH <code>.phenopacket.json</code>, or launch a 1-click vignette
          </p>
        </div>

        <div className="flex items-center gap-sm" style={{ flexWrap: 'wrap' }}>
          <div
            className="flex items-center gap-xs"
            style={{
              background: '#ffffff',
              padding: '5px 10px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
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
      <div style={{ marginBottom: 14 }}>
        <div className="text-xs font-semibold text-muted uppercase tracking-wider flex items-center gap-xs" style={{ marginBottom: 8 }}>
          <Zap size={11} className="text-primary" />
          <span>1-Click Anonymized Clinical Vignettes</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {vignettes.map((v, idx) => {
            const VIcon = VIGNETTE_ICONS[idx % VIGNETTE_ICONS.length];
            const isSelected = selectedVignetteId === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => handleVignetteClick(v)}
                disabled={isRunning}
                className={`vignette-card${isSelected ? ' selected' : ''}`}
              >
                <div className="flex items-center justify-between" style={{ width: '100%' }}>
                  <span style={{ fontSize: '0.68rem', color: 'var(--accent-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {v.subtitle}
                  </span>
                  <VIcon size={13} className="text-primary" />
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                  {v.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {importStatus && (
        <div className="text-xs animate-fade-in" style={{ marginBottom: 8, color: 'var(--accent-teal)', fontWeight: 600 }}>
          {importStatus}
        </div>
      )}

      <textarea
        className="textarea"
        value={notes}
        onChange={(e) => {
          setSelectedVignetteId(null);
          setNotes(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Enter patient clinical notes here, or select a 1-click vignette above..."
        disabled={isRunning}
        rows={5}
      />

      <div className="flex items-center justify-between" style={{ marginTop: 'var(--space-md)', flexWrap: 'wrap', gap: 10 }}>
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
