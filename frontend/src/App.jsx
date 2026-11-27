import { useState, useCallback, useEffect } from 'react';
import { Dna, AlertCircle, AlertTriangle } from 'lucide-react';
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
      ) : (
        <div className="flex flex-col gap-md">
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
            hasResults={hasResults}
          />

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
                <p className="text-sm text-secondary">
                  Select one of the 4 clinical vignettes above, upload a <code>.phenopacket.json</code>, or enter clinical observations.
                </p>
              </div>
            </div>
          )}

          {(analysis.phenotypes.length > 0 || hasResults) && (
            <>
              {(activeTab === 'overview' || !hasResults) && (
                <div className="flex flex-col gap-md">
                  <OnsetTimeline
                    phenotypes={analysis.phenotypes}
                    patientOnsetBucket={analysis.patientOnsetBucket}
                    ranking={analysis.ranking}
                  />

                  <PhenotypePanel phenotypes={analysis.phenotypes} />

                  {hasResults && (
                    <div className="dossier-workspace">
                      <RankingList ranking={analysis.ranking} />

                      <div className="sticky-clarifier-col">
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
            </>
          )}

          {analysis.status === 'idle' && analysis.phenotypes.length === 0 && activeTab === 'overview' && (
            <div className="paper-sheet anim-sheet" style={{ padding: '42px 24px', textAlign: 'center', borderStyle: 'dashed' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--cobalt-soft)', color: 'var(--cobalt)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                <Dna size={26} />
              </div>
              <div style={{ fontSize: '1.18rem', fontWeight: 800, marginBottom: 6 }}>
                Select a vignette or paste clinical notes to start <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.3rem' }}>Bayesian GraphRAG</span>
              </div>
              <p className="text-sm text-secondary" style={{ maxWidth: 560, margin: '0 auto' }}>
                Odyssey-Dx V2 grounds clinical findings to HPO, computes Resnik MICA &amp; Orphanet likelihood ratios,
                surfaces Shannon IG clarifying questions, and verifies every specialist citation.
              </p>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
