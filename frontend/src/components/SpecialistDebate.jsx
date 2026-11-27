import { useState, useMemo } from 'react';
import {
  Users,
  Brain,
  Heart,
  Dna,
  Microscope,
  Activity,
  Eye,
  Layers,
  Scale,
  CheckCircle2,
  XCircle,
  MinusCircle,
  AlertTriangle,
  Stethoscope,
  Filter,
  BookOpen,
} from 'lucide-react';
import { SYSTEM_ABBREVIATIONS } from '../utils/constants';

const SYSTEM_ICONS = {
  neurology: Brain,
  metabolic: Dna,
  genetics: Microscope,
  cardiology: Heart,
  musculoskeletal: Activity,
  sensory: Eye,
  other: Layers,
  reviewer: Scale,
};

export default function SpecialistDebate({ opinions = [], reviewInfo = null, ranking = [] }) {
  const [viewMode, setViewMode] = useState('disease');
  const [selectedSystem, setSelectedSystem] = useState('all');

  const diseaseNameMap = useMemo(() => {
    const map = {};
    (ranking || []).forEach((r) => { map[r.id] = r.name; });
    return map;
  }, [ranking]);

  const allAssessments = useMemo(() => {
    const list = [];
    if (opinions?.length > 0) {
      opinions.forEach((op) => {
        const sys = (op.system || 'other').toLowerCase();
        (op.assessments || []).forEach((a) => {
          list.push({ ...a, system: sys, disease_name: diseaseNameMap[a.disease_id] || a.disease_id });
        });
      });
    } else if (ranking?.length > 0) {
      ranking.forEach((r) => {
        (r.specialist_notes || []).forEach((note) => {
          const match = note.match(/^\[(.*?)\]\s*\((.*?)\)\s*(.*)$/);
          if (match) {
            list.push({
              disease_id: r.id,
              disease_name: r.name,
              system: match[1].toLowerCase(),
              stance: match[2].toLowerCase(),
              confidence: match[2].toLowerCase() === 'support' ? 0.85 : 0.6,
              rationale: match[3],
              cited_hpo_codes: [],
              cited_pmids: [],
            });
          }
        });
      });
    }
    return list;
  }, [opinions, ranking, diseaseNameMap]);

  const diseaseGroups = useMemo(() => {
    const groups = {};
    allAssessments.forEach((item) => {
      if (!groups[item.disease_id]) {
        groups[item.disease_id] = { id: item.disease_id, name: item.disease_name || item.disease_id, assessments: [] };
      }
      groups[item.disease_id].assessments.push(item);
    });
    return Object.values(groups);
  }, [allAssessments]);

  const systemGroups = useMemo(() => {
    const groups = {};
    allAssessments.forEach((item) => {
      if (!groups[item.system]) groups[item.system] = { system: item.system, assessments: [] };
      groups[item.system].assessments.push(item);
    });
    return Object.values(groups);
  }, [allAssessments]);

  const availableSystems = useMemo(() => Array.from(new Set(allAssessments.map((a) => a.system))), [allAssessments]);

  if (allAssessments.length === 0) {
    return (
      <div className="paper-sheet anim-sheet">
        <div className="paper-sheet-body" style={{ padding: '3rem', textAlign: 'center' }}>
          <Stethoscope size={36} className="text-muted" style={{ margin: '0 auto 12px' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>No Specialist Deliberations Yet</div>
          <div className="text-sm text-secondary">Run a clinical case in Studio to convene the 6 parallel specialists and Red-Team Critic.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <Users size={17} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '1rem' }}>
            Multidisciplinary <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.12rem' }}>Specialist Board</span>
          </span>
        </div>

        <div className="flex items-center flex-wrap gap-sm">
          <div className="segmented-bar">
            <button className={`segmented-pill${viewMode === 'disease' ? ' active' : ''}`} onClick={() => setViewMode('disease')}>
              By Disease
            </button>
            <button className={`segmented-pill${viewMode === 'specialty' ? ' active' : ''}`} onClick={() => setViewMode('specialty')}>
              By Specialty
            </button>
          </div>

          {reviewInfo && (
            <span className={`tag-pill ${reviewInfo.round > 1 ? 'tag-amber' : 'tag-emerald'}`}>
              <Scale size={11} />
              <span>Round {reviewInfo.round || 1}{reviewInfo.round > 1 ? ' · Rebuttal Ran' : ' · Consensus'}</span>
            </span>
          )}
        </div>
      </div>

      {availableSystems.length > 1 && (
        <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--line-hairline)', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', background: 'var(--paper-canvas)' }}>
          <span className="text-xs text-muted flex items-center gap-xs" style={{ marginRight: 4, fontWeight: 600 }}>
            <Filter size={11} /> Filter:
          </span>
          <button
            className={`tag-pill ${selectedSystem === 'all' ? 'tag-cobalt' : 'tag-paper'}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setSelectedSystem('all')}
          >
            All ({allAssessments.length})
          </button>
          {availableSystems.map((sys) => {
            const Icon = SYSTEM_ICONS[sys] || Layers;
            return (
              <button
                key={sys}
                className={`tag-pill ${selectedSystem === sys ? 'tag-cobalt' : 'tag-paper'}`}
                style={{ cursor: 'pointer', textTransform: 'capitalize' }}
                onClick={() => setSelectedSystem(sys)}
              >
                <Icon size={10} />
                <span>{sys}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="paper-sheet-body flex flex-col gap-lg">
        {reviewInfo?.objections?.length > 0 && (
          <div style={{ background: 'var(--paper-tint-amber)', border: '1px solid rgba(192, 113, 16, 0.25)', borderRadius: 14, padding: '14px 16px' }}>
            <div className="flex items-center gap-xs" style={{ fontWeight: 800, fontSize: '0.86rem', color: '#7c4706', marginBottom: 8 }}>
              <AlertTriangle size={15} />
              <span>Red-Team Critic Audit ({reviewInfo.objections.length} Flags)</span>
            </div>
            <div className="flex flex-col gap-xs">
              {reviewInfo.objections.map((obj, idx) => (
                <div key={idx} className="text-xs" style={{ color: '#6b3e06', lineHeight: 1.45 }}>
                  <strong>[{(obj.severity || 'minor').toUpperCase()}]</strong> {obj.disease_id ? `${obj.disease_id}: ` : ''}{obj.reason}
                </div>
              ))}
            </div>
          </div>
        )}

        {viewMode === 'disease' && diseaseGroups.map((group) => {
          const items = group.assessments.filter((a) => selectedSystem === 'all' || a.system === selectedSystem);
          if (!items.length) return null;
          return (
            <div key={group.id}>
              <div className="flex items-center justify-between" style={{ paddingBottom: 8, marginBottom: 10, borderBottom: '1px solid var(--line-hairline)' }}>
                <div>
                  <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>{group.name}</span>
                  <span className="mono text-xs text-primary" style={{ marginLeft: 8 }}>{group.id}</span>
                </div>
                <span className="text-xs text-muted">{items.length} evaluations</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 10 }}>
                {items.map((a, idx) => <DebateEntryCard key={idx} a={a} />)}
              </div>
            </div>
          );
        })}

        {viewMode === 'specialty' && systemGroups.map((group) => {
          if (selectedSystem !== 'all' && group.system !== selectedSystem) return null;
          return (
            <div key={group.system}>
              <div className="flex items-center justify-between" style={{ paddingBottom: 8, marginBottom: 10, borderBottom: '1px solid var(--line-hairline)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.96rem', textTransform: 'capitalize' }}>
                  {group.system} Department
                </span>
                <span className="text-xs text-muted">{group.assessments.length} assessments</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 10 }}>
                {group.assessments.map((a, idx) => <DebateEntryCard key={idx} a={a} showDisease />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DebateEntryCard({ a, showDisease = false }) {
  const Icon = SYSTEM_ICONS[a.system] || Layers;
  const stanceTag = a.stance === 'support' ? 'tag-emerald' : a.stance === 'oppose' ? 'tag-crimson' : 'tag-paper';
  return (
    <div style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="flex items-center justify-between gap-xs">
        <div className="flex items-center gap-xs">
          <span className="tag-pill tag-paper mono" style={{ fontSize: '0.64rem', padding: '2px 6px' }}>
            {SYSTEM_ABBREVIATIONS[a.system] || 'GEN'}
          </span>
          <Icon size={13} className="text-primary" />
          <span style={{ fontWeight: 700, fontSize: '0.82rem', textTransform: 'capitalize' }}>
            {showDisease ? a.disease_name : `${a.system} Specialist`}
          </span>
        </div>

        <span className={`tag-pill ${stanceTag}`} style={{ fontSize: '0.64rem' }}>
          {a.stance === 'support' ? <CheckCircle2 size={10} /> : a.stance === 'oppose' ? <XCircle size={10} /> : <MinusCircle size={10} />}
          <span style={{ textTransform: 'uppercase' }}>{a.stance}</span>
        </span>
      </div>

      <p className="text-xs text-secondary" style={{ lineHeight: 1.5 }}>{a.rationale}</p>

      <div className="flex items-center justify-between flex-wrap gap-xs" style={{ marginTop: 'auto' }}>
        <div className="flex flex-wrap gap-xs">
          {a.cited_hpo_codes?.slice(0, 3).map((code) => (
            <span key={code} className="tag-pill tag-emerald mono" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>{code}</span>
          ))}
          {a.cited_pmids?.slice(0, 2).map((pid) => (
            <span key={pid} className="tag-pill tag-cobalt mono" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
              <BookOpen size={9} />
              <span>{pid}</span>
            </span>
          ))}
        </div>
        <span className="mono text-xs text-muted" style={{ fontWeight: 700 }}>
          conf {Number(a.confidence || 0).toFixed(2)}
        </span>
      </div>
    </div>
  );
}
