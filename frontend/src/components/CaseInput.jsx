import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Play,
  X,
  Upload,
  Zap,
  Activity,
  Eye,
  Heart,
  Brain,
  ChevronDown,
  Edit3,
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
  hasResults = false,
}) {
  const [internalNotes, setInternalNotes] = useState('');
  const [vignettes, setVignettes] = useState(FALLBACK_VIGNETTES);
  const [selectedVignetteId, setSelectedVignetteId] = useState(null);
  const [importStatus, setImportStatus] = useState('');
  const [expanded, setExpanded] = useState(true);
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

  // Automatically tuck intake sheet neatly when results arrive so differential & clarifier lead
  useEffect(() => {
    if (hasResults) setExpanded(false);
  }, [hasResults]);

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
    <section className="paper-sheet anim-sheet">
      <div
        className="paper-sheet-header"
        style={{ cursor: hasResults ? 'pointer' : 'default' }}
        onClick={() => hasResults && setExpanded(!expanded)}
      >
        <div className="flex items-center gap-sm">
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: 'var(--cobalt-soft)',
              color: 'var(--cobalt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FileText size={17} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.98rem', letterSpacing: '-0.01em' }}>
              Clinical Intake <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.1rem' }}>Dossier</span>
            </div>
            <div className="text-xs text-muted">
              {!expanded && notes
                ? `${notes.slice(0, 96)}${notes.length > 96 ? '…' : ''}`
                : 'Select a 1-click vignette, import a GA4GH .phenopacket.json, or paste notes'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-sm" onClick={(e) => e.stopPropagation()}>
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

          {hasResults && (
            <button
              className="btn-ink btn-ink-ghost btn-sm"
              onClick={() => setExpanded(!expanded)}
            >
              <Edit3 size={13} />
              <span>{expanded ? 'Collapse' : 'Edit Case'}</span>
              <ChevronDown
                size={14}
                style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 260ms var(--ease-buttery)' }}
              />
            </button>
          )}
        </div>
      </div>

      <div className={`accordion-wrap${expanded ? ' open' : ''}`}>
        <div className="accordion-inner">
          <div className="paper-sheet-body flex flex-col gap-md">
            {/* 4 Zero-Login Tactile Vignettes */}
            <div>
              <div className="flex items-center gap-xs text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>
                <Zap size={12} className="text-primary" />
                <span>1-Click Anonymized Clinical Vignettes</span>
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
                      <div style={{ fontSize: '0.81rem', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.32 }}>
                        {v.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Segmented Age-of-Onset Filter */}
            <div className="flex items-center justify-between flex-wrap gap-sm">
              <div className="flex items-center gap-sm flex-wrap">
                <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Onset Window:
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
                      {opt.value ? opt.label.split(' ')[0] : 'All Ages'}
                    </button>
                  ))}
                </div>
              </div>

              {importStatus && (
                <span className="tag-pill tag-emerald">{importStatus}</span>
              )}
            </div>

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

            <div className="flex items-center justify-between flex-wrap gap-sm">
              <div className="flex items-center gap-md text-xs text-muted">
                <span className="mono">{notes.length} chars</span>
                <span>Press <kbd style={{ padding: '1px 5px', background: '#fff', border: '1px solid var(--line-strong)', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}>Ctrl+Enter</kbd> to analyze</span>
              </div>

              {isRunning ? (
                <button className="btn-ink btn-ink-paper" onClick={onCancel}>
                  <X size={15} />
                  <span>Cancel Run</span>
                </button>
              ) : (
                <button
                  className="btn-ink btn-ink-cobalt"
                  onClick={handleSubmit}
                  disabled={!notes.trim()}
                >
                  <Play size={14} fill="currentColor" />
                  <span>Analyze Clinical Case</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
