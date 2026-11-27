import { useState, useCallback, useEffect } from 'react';
import { AlertCircle, AlertTriangle, Edit3, Plus, Sparkles } from 'lucide-react';
import LandingPage from './components/LandingPage';
import Layout from './components/Layout';
import CaseInput from './components/CaseInput';
import PipelineProgress from './components/PipelineProgress';
import PhenotypePanel from './components/PhenotypePanel';
import RankingList from './components/RankingList';
import NextStepsPanel from './components/NextStepsPanel';
import ClarifierPanel from './components/ClarifierPanel';
import OnsetTimeline from './components/OnsetTimeline';
import BenchmarkView from './components/BenchmarkView';
import SpecialistDebate from './components/SpecialistDebate';
import GraphVisualization from './components/GraphVisualization';
import { useAnalysis } from './hooks/useAnalysis';
import { useCases } from './hooks/useCases';
import { exportPhenopacketFile } from './utils/api';

export default function App() {
  const [showApp, setShowApp] = useState(false);
  const [inputNotes, setInputNotes] = useState('');
  const [onsetFilter, setOnsetFilter] = useState('');
  const [editingCase, setEditingCase] = useState(false);
  const analysis = useAnalysis();
  const { cases, saveCase, clearCases } = useCases();
  const [activeTab, setActiveTab] = useState('overview');

  const handleSubmit = useCallback(
    (notes, options = {}) => {
      setInputNotes(notes);
      setEditingCase(false);
      setActiveTab('overview');
      analysis.analyze(notes, true, {
        phenotypes: options.phenotypes,
        onsetFilter: options.onsetFilter !== undefined ? options.onsetFilter : onsetFilter,
      });
    },
    [analysis, onsetFilter]
  );

  useEffect(() => {
    if (analysis.status === 'complete' && analysis.ranking.length > 0) {
      saveCase({
        threadId: analysis.threadId,
        notes: inputNotes,
        ranking: analysis.ranking,
        phenotypes: analysis.phenotypes,
        opinions: analysis.opinions,
        reviewInfo: analysis.reviewInfo,
        nextSteps: analysis.nextSteps,
        clarifyingQuestions: analysis.clarifyingQuestions,
        citationReport: analysis.citationReport,
        patientOnsetBucket: analysis.patientOnsetBucket,
      });
    }
  }, [
    analysis.status,
    analysis.ranking,
    analysis.threadId,
    analysis.phenotypes,
    analysis.opinions,
    analysis.reviewInfo,
    analysis.nextSteps,
    analysis.clarifyingQuestions,
    analysis.citationReport,
    analysis.patientOnsetBucket,
    inputNotes,
    saveCase,
  ]);

  const handleSelectCase = useCallback(
    (selectedCase) => {
      if (!selectedCase) return;
      if (selectedCase.notes) setInputNotes(selectedCase.notes);
      setOnsetFilter(selectedCase.patientOnsetBucket || '');
      setEditingCase(false);
      analysis.loadSavedSession(selectedCase);
      setActiveTab('overview');
    },
    [analysis]
  );

  const handleNewCase = useCallback(() => {
    analysis.reset();
    setInputNotes('');
    setOnsetFilter('');
    setEditingCase(false);
    setActiveTab('overview');
  }, [analysis]);

  const handleExportPhenopacket = async () => {
    try {
      const pkt = await exportPhenopacketFile({
        caseId: analysis.threadId || 'odyssey-dx-case',
        phenotypes: analysis.phenotypes,
        ranking: analysis.ranking,
        onsetBucket: analysis.patientOnsetBucket || onsetFilter,
      });
      const blob = new Blob([JSON.stringify(pkt, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pkt.id || 'case'}.phenopacket.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore export failure
    }
  };

  if (!showApp) {
    return (
      <LandingPage
        onLaunchApp={() => setShowApp(true)}
        onLaunchBenchmarks={() => {
          setShowApp(true);
          setActiveTab('benchmarks');
        }}
      />
    );
  }

  const hasResults = analysis.status === 'complete' && analysis.ranking.length > 0;
  const isIdle = analysis.status === 'idle' && analysis.phenotypes.length === 0;
  const showComposer = isIdle || editingCase;

  return (
    <Layout
      cases={cases}
      onSelectCase={handleSelectCase}
      activeCaseId={analysis.threadId}
      onClearCases={clearCases}
      onNewCase={handleNewCase}
      onBackToLanding={() => setShowApp(false)}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      rankingCount={analysis.ranking?.length || 0}
      opinionsCount={analysis.opinions?.length || 0}
      citationReport={analysis.citationReport}
      hasResults={hasResults}
      onExportPhenopacket={handleExportPhenopacket}
    >
      {activeTab === 'benchmarks' ? (
        <BenchmarkView />
      ) : isIdle ? (
        /* ── ZERO-CLUTTER FOCUSED INTAKE STAGE ────────────────────── */
        <div className="intake-stage anim-sheet">
          <div style={{ textAlign: 'center', marginBottom: 4 }}>
            <div className="hero-eyebrow" style={{ marginBottom: 12 }}>
              <Sparkles size={13} />
              <span>Odyssey-Dx V2 · Bayesian GraphRAG Studio</span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.12 }}>
              Begin a <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.1em' }}>diagnostic evaluation</span>
            </h1>
            <p className="text-sm text-secondary" style={{ maxWidth: 560, margin: '6px auto 0' }}>
              Launch one of the 4 anonymized vignettes below, drop a GA4GH <code>.phenopacket.json</code>, or paste clinical notes.
            </p>
          </div>

          <CaseInput
            notes={inputNotes}
            onNotesChange={setInputNotes}
            onSubmit={handleSubmit}
            isRunning={analysis.status === 'running'}
            onCancel={analysis.cancel}
            onsetFilter={onsetFilter}
            onOnsetFilterChange={(val) => {
              setOnsetFilter(val);
              analysis.setPatientOnsetBucket(val);
            }}
          />

          <div className="flex items-center justify-center flex-wrap gap-md text-xs text-muted" style={{ fontWeight: 600 }}>
            <span>12,883 Diseases</span>
            <span>&bull;</span>
            <span>19,894 HPO Terms</span>
            <span>&bull;</span>
            <span>6 Parallel Specialists</span>
            <span>&bull;</span>
            <span>&lt;30 ms Shannon IG Clarifier</span>
          </div>
        </div>
      ) : (
        /* ── 3-ZONE BALANCED DIAGNOSTIC COCKPIT ──────────────────── */
        <div className="cockpit-shell">
          {/* Top Compact Case & Telemetry Ribbon */}
          <div className="cockpit-ribbon anim-sheet">
            <div className="flex items-center gap-sm" style={{ minWidth: 0, flex: 1 }}>
              <span className="tag-pill tag-cobalt mono" style={{ fontSize: '0.68rem' }}>ACTIVE CASE</span>
              <span
                className="text-sm"
                style={{
                  fontWeight: 600,
                  color: 'var(--ink-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: 540,
                }}
                title={inputNotes}
              >
                {inputNotes || 'Phenopacket Clinical Evaluation'}
              </span>
            </div>

            <div className="flex items-center gap-xs">
              <button
                className="btn-ink btn-ink-paper btn-sm"
                onClick={() => setEditingCase((v) => !v)}
              >
                <Edit3 size={13} />
                <span>{editingCase ? 'Close Editor' : 'Edit Case'}</span>
              </button>
              <button className="btn-ink btn-ink-primary btn-sm" onClick={handleNewCase}>
                <Plus size={13} />
                <span>New Case</span>
              </button>
            </div>
          </div>

          {/* Expandable Editor Drawer (Only shown when user clicks Edit Case) */}
          {showComposer && (
            <CaseInput
              notes={inputNotes}
              onNotesChange={setInputNotes}
              onSubmit={handleSubmit}
              isRunning={analysis.status === 'running'}
              onCancel={analysis.cancel}
              onsetFilter={onsetFilter}
              onOnsetFilterChange={(val) => {
                setOnsetFilter(val);
                analysis.setPatientOnsetBucket(val);
              }}
            />
          )}

          {/* Live Pipeline Progress Bar (auto-compact during/after run) */}
          <PipelineProgress
            currentStage={analysis.currentStage}
            completedStages={analysis.completedStages}
            status={analysis.status}
            elapsed={analysis.elapsed}
          />

          {analysis.status === 'error' && (
            <div className="paper-sheet anim-sheet" style={{ borderColor: 'rgba(196, 52, 52, 0.3)', background: 'var(--paper-tint-crimson)' }}>
              <div className="paper-sheet-body flex items-center gap-sm" style={{ color: 'var(--crimson)' }}>
                <AlertCircle size={18} />
                <span className="text-sm"><strong>Analysis Error:</strong> {analysis.error}</span>
              </div>
            </div>
          )}

          {analysis.status === 'complete' && !hasResults && analysis.phenotypes.length === 0 && (
            <div className="paper-sheet anim-sheet" style={{ borderColor: 'rgba(192, 113, 16, 0.35)' }}>
              <div className="paper-sheet-body" style={{ textAlign: 'center', padding: '2rem' }}>
                <AlertTriangle size={28} style={{ color: 'var(--amber)', margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>No Recognizable Phenotypes Extracted</div>
                <p className="text-sm text-secondary">Click <strong>Edit Case</strong> above to select a preset vignette or add clinical signs.</p>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (analysis.phenotypes.length > 0 || hasResults) && (
            <div className="cockpit-grid">
              {/* ZONE 1 (LEFT RAIL): Patient Evidence + Onset Scale */}
              <aside className="cockpit-left-rail">
                <OnsetTimeline
                  phenotypes={analysis.phenotypes}
                  patientOnsetBucket={analysis.patientOnsetBucket}
                  ranking={analysis.ranking}
                />
                <PhenotypePanel phenotypes={analysis.phenotypes} />
              </aside>

              {/* ZONE 2 (CENTER STAGE): #1 Spotlight + Ranked Differential */}
              <section style={{ minWidth: 0 }}>
                {hasResults ? (
                  <RankingList ranking={analysis.ranking} />
                ) : (
                  <div className="paper-sheet anim-sheet" style={{ padding: '44px 24px', textAlign: 'center' }}>
                    <div className="text-sm text-secondary">
                      Computing Resnik MICA &amp; Orphanet Bayesian posteriors across 12,883 disorders...
                    </div>
                  </div>
                )}
              </section>

              {/* ZONE 3 (RIGHT RAIL): Interactive Shannon IG Clarifier + Lab Roadmap */}
              <aside className="cockpit-right-rail">
                {hasResults && (
                  <>
                    <ClarifierPanel
                      questions={analysis.clarifyingQuestions}
                      onAnswer={analysis.answerClarifier}
                      latencyMs={analysis.clarifyLatencyMs}
                    />
                    <NextStepsPanel nextSteps={analysis.nextSteps} />
                  </>
                )}
              </aside>
            </div>
          )}

          {activeTab === 'debate' && (
            <SpecialistDebate
              opinions={analysis.opinions}
              reviewInfo={analysis.reviewInfo}
              ranking={analysis.ranking}
            />
          )}

          {activeTab === 'graph' && (
            <GraphVisualization
              phenotypes={analysis.phenotypes}
              ranking={analysis.ranking}
            />
          )}
        </div>
      )}
    </Layout>
  );
}
