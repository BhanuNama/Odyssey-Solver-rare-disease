import { useState, useCallback, useEffect } from 'react';
import {
  Dna,
  Layers,
  Users,
  Network,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Download,
  ShieldCheck,
} from 'lucide-react';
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
  const analysis = useAnalysis();
  const { cases, saveCase, clearCases } = useCases();
  const [activeTab, setActiveTab] = useState('overview');

  const handleSubmit = useCallback(
    (notes, options = {}) => {
      setInputNotes(notes);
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
      analysis.loadSavedSession(selectedCase);
      setActiveTab('overview');
    },
    [analysis]
  );

  const handleNewCase = useCallback(() => {
    analysis.reset();
    setInputNotes('');
    setOnsetFilter('');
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
      // ignore export error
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

  return (
    <Layout
      cases={cases}
      onSelectCase={handleSelectCase}
      activeCaseId={analysis.threadId}
      onClearCases={clearCases}
      onNewCase={handleNewCase}
      onBackToLanding={() => setShowApp(false)}
      onOpenBenchmarks={() => setActiveTab('benchmarks')}
    >
      {/* Top Navigation Tabs (always accessible so Benchmarks can be opened anytime) */}
      <div style={{ marginBottom: 'var(--space-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button
            className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <Layers size={14} style={{ marginRight: 6 }} />
            <span>Overview &amp; Clarifier</span>
            {analysis.ranking?.length > 0 && (
              <span className="badge badge-neutral" style={{ marginLeft: 6, fontSize: '0.65rem', padding: '1px 6px' }}>
                {analysis.ranking.length}
              </span>
            )}
          </button>
          <button
            className={`tab ${activeTab === 'debate' ? 'active' : ''}`}
            onClick={() => setActiveTab('debate')}
          >
            <Users size={14} style={{ marginRight: 6 }} />
            <span>Specialist Debate</span>
            {analysis.opinions?.length > 0 && (
              <span className="badge badge-primary-subtle" style={{ marginLeft: 6, fontSize: '0.65rem', padding: '1px 6px' }}>
                {analysis.opinions.length}
              </span>
            )}
          </button>
          <button
            className={`tab ${activeTab === 'graph' ? 'active' : ''}`}
            onClick={() => setActiveTab('graph')}
          >
            <Network size={14} style={{ marginRight: 6 }} />
            <span>3-Tier Knowledge Graph</span>
          </button>
          <button
            className={`tab ${activeTab === 'benchmarks' ? 'active' : ''}`}
            onClick={() => setActiveTab('benchmarks')}
          >
            <BarChart3 size={14} style={{ marginRight: 6 }} />
            <span>100-Case Benchmarks</span>
          </button>
        </div>

        <div className="flex items-center gap-sm">
          {analysis.citationReport && (
            <span className="badge badge-green flex items-center gap-xs" style={{ fontSize: '0.7rem' }}>
              <ShieldCheck size={12} />
              <span>
                Citations: {Math.round((analysis.citationReport.grounding_rate ?? 1) * 100)}% Verified
                {analysis.citationReport.stripped_count > 0
                  ? ` (${analysis.citationReport.stripped_count} stripped)`
                  : ''}
              </span>
            </span>
          )}
          {hasResults && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleExportPhenopacket}
              title="Export GA4GH Phenopacket v2 JSON"
            >
              <Download size={13} style={{ marginRight: 5 }} />
              <span>Export .phenopacket.json</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'benchmarks' ? (
        <BenchmarkView />
      ) : (
        <>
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

          <PipelineProgress
            currentStage={analysis.currentStage}
            completedStages={analysis.completedStages}
            status={analysis.status}
            elapsed={analysis.elapsed}
          />

          {analysis.status === 'error' && (
            <div className="section-card animate-fade-in" style={{ marginTop: 'var(--space-lg)' }}>
              <div className="section-body">
                <div className="objection-card major">
                  <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
                  <div className="objection-text">
                    <strong>Analysis Error:</strong> {analysis.error}
                  </div>
                </div>
              </div>
            </div>
          )}

          {analysis.status === 'complete' && !hasResults && analysis.phenotypes.length === 0 && (
            <div className="section-card animate-fade-in" style={{ marginTop: 'var(--space-lg)', borderLeft: '4px solid #f59e0b' }}>
              <div className="section-body" style={{ textAlign: 'center', padding: 'var(--space-xl) var(--space-md)' }}>
                <AlertTriangle size={28} style={{ color: '#f59e0b', margin: '0 auto 8px' }} />
                <h3 style={{ fontSize: '1.2rem', marginBottom: 6 }}>No Clinical Phenotypes Detected</h3>
                <p className="text-sm text-secondary">
                  Select one of the 1-click clinical vignettes above, upload a GA4GH <code>.phenopacket.json</code>, or enter clinical findings.
                </p>
              </div>
            </div>
          )}

          {(analysis.phenotypes.length > 0 || hasResults) && (
            <>
              {(activeTab === 'overview' || !hasResults) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)', marginTop: 'var(--space-lg)' }}>
                  <OnsetTimeline
                    phenotypes={analysis.phenotypes}
                    patientOnsetBucket={analysis.patientOnsetBucket}
                    ranking={analysis.ranking}
                  />

                  <PhenotypePanel phenotypes={analysis.phenotypes} />

                  {hasResults && (
                    <div
                      className="differential-layout"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
                        gap: 'var(--space-lg)',
                        alignItems: 'start',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
                        <RankingList ranking={analysis.ranking} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
                        <ClarifierPanel
                          questions={analysis.clarifyingQuestions}
                          onAnswer={analysis.answerClarifier}
                          latencyMs={analysis.clarifyLatencyMs}
                        />
                        <NextStepsPanel nextSteps={analysis.nextSteps} />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'debate' && hasResults && (
                <div style={{ marginTop: 'var(--space-lg)' }}>
                  <SpecialistDebate
                    opinions={analysis.opinions}
                    reviewInfo={analysis.reviewInfo}
                    ranking={analysis.ranking}
                  />
                </div>
              )}

              {activeTab === 'graph' && hasResults && (
                <div style={{ marginTop: 'var(--space-lg)' }}>
                  <GraphVisualization
                    phenotypes={analysis.phenotypes}
                    ranking={analysis.ranking}
                  />
                </div>
              )}
            </>
          )}

          {analysis.status === 'idle' && analysis.phenotypes.length === 0 && (
            <div className="empty-state" style={{ marginTop: 'var(--space-xl)' }}>
              <div className="empty-state-icon-box">
                <Dna size={32} className="text-primary" />
              </div>
              <h3 className="empty-state-title">
                Click any vignette or paste notes to start <em>Bayesian GraphRAG</em>
              </h3>
              <p className="empty-state-text">
                Odyssey-Dx V2 grounds clinical findings to HPO, computes Resnik MICA &amp; Orphanet Bayesian Likelihood Ratios,
                surfaces Shannon IG clarifying questions, and verifies every specialist citation.
              </p>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
