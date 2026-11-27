import { useEffect, useRef, useState } from 'react';
import {
  Play,
  X,
  Upload,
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
    <section className="paper-sheet anim-sheet" style={{ padding: '20px 22px' }}>
      {/* 4 Zero-Login Tactile Vignettes */}
      <div style={{ marginBottom: 16 }}>
        <div className="flex items-center justify-between flex-wrap gap-sm" style={{ marginBottom: 10 }}>
          <div className="flex items-center gap-xs text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            <Zap size={12} className="text-primary" />
            <span>1-Click Anonymized Clinical Vignettes</span>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.phenopacket.json"
              onChange={handlePhenopacketUpload}
              style={{ display: 'none' }}
            />
            <button
              className="btn-ink btn-ink-paper btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRunning}
            >
              <Upload size={13} />
              <span>Import .phenopacket.json</span>
            </button>
          </div>
        </div>

        <div className="vignette-grid">
          {vignettes.map((v, idx) => {
            const VIcon = VIGNETTE_ICONS[idx % VIGNETTE_ICONS.length];
            const isSel = selectedVignetteId === v.id;
            return (
              <button
                key={v.id}
                type="button"
                disabled={isRunning}
                onClick={() => handleVignetteClick(v)}
                className={`vignette-sheet${isSel ? ' selected' : ''}`}
              >
                <div className="flex items-center justify-between" style={{ width: '100%' }}>
                  <span className="text-xs text-primary" style={{ fontWeight: 700, fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {v.subtitle}
                  </span>
                  <VIcon size={13} className="text-primary" />
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.32 }}>
                  {v.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clinical Textarea */}
      <textarea
        className="dossier-textarea"
        value={notes}
        onChange={(e) => {
          setSelectedVignetteId(null);
          setNotes(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Paste patient clinical observations, physical exam signs, lab values, onset timeline, and family history..."
        disabled={isRunning}
        rows={4}
      />

      {importStatus && (
        <div style={{ marginTop: 8 }}>
          <span className="tag-pill tag-emerald">{importStatus}</span>
        </div>
      )}

      {/* Bottom Action & Onset Bar */}
      <div className="flex items-center justify-between flex-wrap gap-sm" style={{ marginTop: 14 }}>
        <div className="flex items-center gap-sm flex-wrap">
          <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Onset:
          </span>
          <div className="segmented-bar">
            {ONSET_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isRunning}
                onClick={() => onOnsetFilterChange?.(opt.value)}
                className={`segmented-pill${(onsetFilter || '') === opt.value ? ' active' : ''}`}
              >
                {opt.value ? opt.label.split(' ')[0] : 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-md">
          <span className="mono text-xs text-muted">{notes.length} chars</span>
          {isRunning ? (
            <button className="btn-ink btn-ink-paper" onClick={onCancel}>
              <X size={15} />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              className="btn-ink btn-ink-cobalt"
              onClick={handleSubmit}
              disabled={!notes.trim()}
            >
              <Play size={14} fill="currentColor" />
              <span>Run Bayesian GraphRAG</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
