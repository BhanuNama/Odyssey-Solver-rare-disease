import { useState } from 'react';
import {
  ChevronDown,
  Dna,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Brain,
  Microscope,
  Heart,
  Activity,
  Eye,
  Layers,
  Check,
  ShieldCheck,
} from 'lucide-react';

const SYSTEM_ICONS = {
  neurology: Brain,
  metabolic: Dna,
  genetics: Microscope,
  cardiology: Heart,
  musculoskeletal: Activity,
  sensory: Eye,
  other: Layers,
};

export default function RankingCard({ disease, rank, defaultExpanded = false }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const posteriorPct = Math.round((disease.bayesian_posterior || 0) * 100);
  const barWidth = Math.max(posteriorPct, Math.min(100, Math.round((disease.final_score || 0) * 100)));

  const parseNote = (note) => {
    const match = note.match(/^\[(.*?)\]\s*\((.*?)\)\s*(.*)$/);
    if (match) {
      return { system: match[1].toLowerCase(), stance: match[2].toLowerCase(), rationale: match[3] };
    }
    return { system: 'other', stance: 'neutral', rationale: note };
  };

  return (
    <div className={`candidate-dossier${rank === 1 ? ' rank-top' : ''}`}>
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          padding: '13px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        {/* Editorial Rank Badge */}
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: rank === 1 ? 'linear-gradient(135deg, #254edb, #0e7c66)' : 'var(--paper-muted)',
            color: rank === 1 ? '#ffffff' : 'var(--ink-secondary)',
            fontWeight: 800,
            fontSize: '0.84rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          #{rank}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="flex items-center flex-wrap gap-xs" style={{ marginBottom: 4 }}>
            {rank === 1 && (
              <span className="tag-pill tag-cobalt" style={{ fontSize: '0.63rem', padding: '1px 7px' }}>
                <Sparkles size={10} />
                <span>Leading Hypothesis</span>
              </span>
            )}
            <span className="tag-pill tag-paper mono" style={{ fontSize: '0.64rem', padding: '1px 7px' }}>
              {disease.id}
            </span>
            {disease.genes?.slice(0, 3).map((g) => (
              <span key={g} className="tag-pill tag-violet mono" style={{ fontSize: '0.64rem', padding: '1px 7px' }}>
                <Dna size={9} />
                <span>{g}</span>
              </span>
            ))}
            {disease.verified_citations?.length > 0 && (
              <span className="tag-pill tag-emerald" style={{ fontSize: '0.64rem', padding: '1px 7px' }}>
                <ShieldCheck size={10} />
                <span>{disease.verified_citations.length} Verified</span>
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: '0.96rem',
              fontWeight: 800,
              color: 'var(--ink-primary)',
              lineHeight: 1.25,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={disease.name}
          >
            {disease.name}
          </div>

          <div className="text-xs text-muted" style={{ marginTop: 2 }}>
            {disease.matched_hpo?.length || 0} matched HPO &bull; MICA {Number(disease.mica_score || 0).toFixed(2)}
          </div>
        </div>

        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="mono" style={{ fontSize: '1.18rem', fontWeight: 800, color: rank === 1 ? 'var(--cobalt)' : 'var(--ink-primary)', lineHeight: 1 }}>
            {posteriorPct}%
          </div>
          <div className="mono text-xs text-muted" style={{ fontSize: '0.65rem', marginTop: 2 }}>
            score {(disease.final_score || 0).toFixed(3)}
          </div>
          <div className="flex items-center justify-end gap-xs text-xs text-primary" style={{ marginTop: 3, fontWeight: 600 }}>
            <span style={{ fontSize: '0.68rem' }}>{expanded ? 'Hide' : 'Details'}</span>
            <ChevronDown
              size={13}
              style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 260ms var(--ease-buttery)' }}
            />
          </div>
        </div>
      </div>

      {/* Posterior Progress Track */}
      <div style={{ padding: '0 16px 10px' }}>
        <div className="posterior-track">
          <div
            className="posterior-fill"
            style={{
              width: `${barWidth}%`,
              background: rank === 1 ? 'linear-gradient(90deg, #254edb, #0e7c66)' : '#94a3b8',
            }}
          />
        </div>
      </div>

      {/* Smooth Grid Accordion Details */}
      <div className={`accordion-wrap${expanded ? ' open' : ''}`}>
        <div className="accordion-inner">
          <div
            style={{
              padding: '14px 16px 18px',
              borderTop: '1px solid var(--line-hairline)',
              background: 'var(--paper-canvas)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              <MiniMetric label="Bayesian Post." value={`${posteriorPct}%`} color="var(--emerald)" />
              <MiniMetric label="Resnik MICA" value={Number(disease.mica_score || 0).toFixed(2)} color="var(--ink-primary)" />
              <MiniMetric
                label="Panel Stance"
                value={`${(disease.panel_consensus || 0) >= 0 ? '+' : ''}${(disease.panel_consensus || 0).toFixed(2)}`}
                color={(disease.panel_consensus || 0) >= 0 ? 'var(--emerald)' : 'var(--crimson)'}
              />
              <MiniMetric label="Composite" value={(disease.final_score || 0).toFixed(3)} color="var(--cobalt)" highlight />
            </div>

            {disease.matched_hpo?.length > 0 && (
              <div>
                <div className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                  Matched HPO Evidence ({disease.matched_hpo.length})
                </div>
                <div className="flex flex-wrap gap-xs">
                  {disease.matched_hpo.map((code) => (
                    <span key={code} className="tag-pill tag-emerald mono" style={{ fontSize: '0.68rem' }}>
                      <Check size={10} />
                      <span>{code}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {disease.specialist_notes?.length > 0 && (
              <div>
                <div className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                  Specialist Assessments
                </div>
                <div className="flex flex-col gap-xs">
                  {disease.specialist_notes.map((note, idx) => {
                    const parsed = parseNote(note);
                    const SIcon = SYSTEM_ICONS[parsed.system] || Layers;
                    return (
                      <div key={idx} style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 10, padding: '9px 12px' }}>
                        <div className="flex items-center justify-between" style={{ marginBottom: 3 }}>
                          <div className="flex items-center gap-xs">
                            <SIcon size={12} className="text-primary" />
                            <span style={{ textTransform: 'capitalize', fontWeight: 700, fontSize: '0.78rem' }}>
                              {parsed.system}
                            </span>
                          </div>
                          <span
                            className={`tag-pill ${parsed.stance === 'support' ? 'tag-emerald' : parsed.stance === 'oppose' ? 'tag-crimson' : 'tag-paper'}`}
                            style={{ fontSize: '0.62rem', padding: '1px 7px' }}
                          >
                            {parsed.stance === 'support' ? <CheckCircle2 size={9} /> : parsed.stance === 'oppose' ? <XCircle size={9} /> : <MinusCircle size={9} />}
                            <span style={{ textTransform: 'uppercase' }}>{parsed.stance}</span>
                          </span>
                        </div>
                        <div className="text-xs text-secondary" style={{ lineHeight: 1.45 }}>
                          {parsed.rationale}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {disease.open_objections?.length > 0 && (
              <div>
                <div className="text-xs" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6, color: 'var(--amber)' }}>
                  Red-Team Flags ({disease.open_objections.length})
                </div>
                <div className="flex flex-col gap-xs">
                  {disease.open_objections.map((obj, idx) => (
                    <div key={idx} style={{ background: 'var(--paper-tint-amber)', border: '1px solid rgba(192, 113, 16, 0.22)', borderRadius: 10, padding: '8px 12px', display: 'flex', gap: 8, fontSize: '0.78rem', color: '#7c4706' }}>
                      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{obj}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniMetric({ label, value, color, highlight = false }) {
  return (
    <div
      style={{
        background: highlight ? 'var(--paper-tint-cobalt)' : '#ffffff',
        border: highlight ? '1px solid rgba(37, 78, 219, 0.25)' : '1px solid var(--line-hairline)',
        borderRadius: 10,
        padding: '8px 10px',
        textAlign: 'center',
      }}
    >
      <div className="mono" style={{ fontSize: '0.92rem', fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', marginTop: 1 }}>{label}</div>
    </div>
  );
}
