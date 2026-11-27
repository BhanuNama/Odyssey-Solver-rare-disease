import { useState, useCallback, useRef } from 'react';
import { clarifyDiagnosis, streamDiagnosis, submitDiagnosis } from '../utils/api';

/**
 * Hook for managing an Odyssey-Dx V2 diagnostic session, including
 * zero-LLM (<30ms) interactive Shannon Information-Gain clarification updates.
 */
export function useAnalysis() {
  const [status, setStatus] = useState('idle');
  const [currentStage, setCurrentStage] = useState(null);
  const [completedStages, setCompletedStages] = useState([]);
  const [phenotypes, setPhenotypes] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [ranking, setRanking] = useState([]);
  const [nextSteps, setNextSteps] = useState(null);
  const [opinions, setOpinions] = useState([]);
  const [reviewInfo, setReviewInfo] = useState(null);
  const [clarifyingQuestions, setClarifyingQuestions] = useState([]);
  const [skippedIds, setSkippedIds] = useState([]);
  const [clarifyLatencyMs, setClarifyLatencyMs] = useState(null);
  const [citationReport, setCitationReport] = useState(null);
  const [patientOnsetBucket, setPatientOnsetBucket] = useState('');
  const [error, setError] = useState(null);
  const [threadId, setThreadId] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const reset = useCallback(() => {
    setStatus('idle');
    setCurrentStage(null);
    setCompletedStages([]);
    setPhenotypes([]);
    setCandidates([]);
    setRanking([]);
    setNextSteps(null);
    setOpinions([]);
    setReviewInfo(null);
    setClarifyingQuestions([]);
    setSkippedIds([]);
    setClarifyLatencyMs(null);
    setCitationReport(null);
    setPatientOnsetBucket('');
    setError(null);
    setThreadId(null);
    setElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const analyze = useCallback(async (notes, useStreaming = true, options = {}) => {
    reset();
    setStatus('running');
    if (options.onsetFilter) setPatientOnsetBucket(options.onsetFilter);

    timerRef.current = setInterval(() => {
      setElapsed(prev => prev + 1);
    }, 1000);

    if (useStreaming) {
      streamRef.current = streamDiagnosis(
        notes,
        null,
        (data) => {
          const stage = data.stage;
          setCurrentStage(stage);
          setCompletedStages(prev => (stage && !prev.includes(stage) ? [...prev, stage] : prev));

          if (stage === 'extract') {
            if (data.phenotypes) setPhenotypes(data.phenotypes);
            if (data.patient_onset_bucket) setPatientOnsetBucket(data.patient_onset_bucket);
          }
          if (stage === 'retrieve') {
            if (data.candidates) setCandidates(data.candidates);
            if (data.clarifying_questions) setClarifyingQuestions(data.clarifying_questions);
          }
          if (stage === 'specialist' && data.opinions) {
            setOpinions(data.opinions);
          }
          if (stage === 'reviewer') {
            setReviewInfo({
              needs_revision: data.needs_revision,
              round: data.round,
              objections: data.objections || [],
              divergence_detected: data.divergence_detected || false,
              obligate_contradiction: data.obligate_contradiction || false,
            });
            if (data.citation_report) setCitationReport(data.citation_report);
          }
          if (stage === 'cmo' && data.ranking) {
            setRanking(data.ranking);
          }
          if (stage === 'plan_next' && data.next_steps) {
            setNextSteps(data.next_steps);
            if (data.next_steps.clarifying_questions?.length) {
              setClarifyingQuestions(data.next_steps.clarifying_questions);
            }
          }
          if (data.thread_id) setThreadId(data.thread_id);
        },
        (err) => {
          setStatus('error');
          setError(err.message);
          if (timerRef.current) clearInterval(timerRef.current);
        },
        (data) => {
          setStatus('complete');
          setCurrentStage(null);
          if (data?.thread_id) setThreadId(data.thread_id);
          if (timerRef.current) clearInterval(timerRef.current);
        },
        options
      );
    } else {
      try {
        const result = await submitDiagnosis(notes, null, options.phenotypes, options.onsetFilter);
        setPhenotypes(result.phenotypes || []);
        setRanking(result.ranking || []);
        setNextSteps(result.next_steps || null);
        setOpinions(result.opinions || []);
        setClarifyingQuestions(result.clarifying_questions || result.next_steps?.clarifying_questions || []);
        setCitationReport(result.citation_report || null);
        if (result.patient_onset_bucket) setPatientOnsetBucket(result.patient_onset_bucket);
        setReviewInfo({
          objections: result.objections || [],
          round: result.rebuttal_triggered ? 2 : 1,
          needs_revision: false,
        });
        setThreadId(result.thread_id);
        setStatus('complete');
        setCompletedStages(['extract', 'retrieve', 'specialist', 'reviewer', 'cmo', 'plan_next']);
      } catch (err) {
        setStatus('error');
        setError(err.message);
      } finally {
        if (timerRef.current) clearInterval(timerRef.current);
      }
    }
  }, [reset]);

  /**
   * Zero-LLM (<30ms) live clarifier interaction: Yes / No / Skip
   */
  const answerClarifier = useCallback(async (question, answer) => {
    const hpoId = question.hpo_id;
    let nextPhenotypes = [...phenotypes];
    let nextSkipped = [...skippedIds];

    if (answer === 'yes' || answer === 'no') {
      const negated = answer === 'no';
      const existingIdx = nextPhenotypes.findIndex(p => p.hpo_id === hpoId);
      const entry = {
        text: question.hpo_label,
        hpo_id: hpoId,
        hpo_label: question.hpo_label,
        negated,
        onset: '',
        onset_bucket: patientOnsetBucket || '',
        system: 'genetics',
      };
      if (existingIdx >= 0) nextPhenotypes[existingIdx] = entry;
      else nextPhenotypes.push(entry);
    } else if (answer === 'skip') {
      if (!nextSkipped.includes(hpoId)) nextSkipped.push(hpoId);
    }

    const presentIds = nextPhenotypes.filter(p => !p.negated).map(p => p.hpo_id);
    const absentIds = nextPhenotypes.filter(p => p.negated).map(p => p.hpo_id);

    const res = await clarifyDiagnosis({
      presentIds,
      absentIds,
      skippedIds: nextSkipped,
      onsetFilter: patientOnsetBucket,
      topK: 10,
    });

    setPhenotypes(nextPhenotypes);
    setSkippedIds(nextSkipped);
    setCandidates(res.candidates || []);
    setClarifyingQuestions(res.clarifying_questions || []);
    setClarifyLatencyMs(res.latency_ms);

    // Live-recompute ranking probabilities & matched HPOs in-place so cards & 3-tier graph update instantaneously
    const updatedTop = (res.candidates || []).slice(0, 5).map(c => {
      const prev = ranking.find(r => r.id === c.id);
      return {
        id: c.id,
        name: c.name,
        genes: c.genes || [],
        final_score: round4(0.65 * (0.55 * (c.graph_norm || 0) + 0.45 * (c.bayesian_posterior || 0)) + 0.35 * (((prev?.panel_consensus || 0) + 1) / 2)),
        graph_norm: c.graph_norm,
        mica_score: c.mica_score,
        bayesian_posterior: c.bayesian_posterior,
        panel_consensus: prev?.panel_consensus || 0,
        matched_hpo: c.matched_hpo || [],
        contradicted_hpo: c.contradicted_hpo || [],
        onset_buckets: c.onset_buckets || [],
        onset_compatible: c.onset_compatible ?? true,
        open_objections: prev?.open_objections || [],
        specialist_notes: prev?.specialist_notes || [],
        verified_citations: prev?.verified_citations || [],
      };
    });
    if (updatedTop.length > 0) {
      setRanking(updatedTop);
    }
  }, [phenotypes, skippedIds, patientOnsetBucket, ranking]);

  const cancel = useCallback(() => {
    if (streamRef.current) streamRef.current.abort();
    setStatus('idle');
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const loadSavedSession = useCallback((session) => {
    reset();
    setStatus('complete');
    setThreadId(session.id || session.threadId || null);
    setPhenotypes(session.phenotypes || []);
    setCandidates(session.candidates || session.ranking || []);
    setRanking(session.ranking || []);
    setNextSteps(session.nextSteps || session.next_steps || null);
    setOpinions(session.opinions || []);
    setClarifyingQuestions(session.clarifyingQuestions || session.nextSteps?.clarifying_questions || []);
    setCitationReport(session.citationReport || null);
    setPatientOnsetBucket(session.patientOnsetBucket || '');
    setReviewInfo(
      session.reviewInfo ||
      (session.objections ? { objections: session.objections, round: 1, needs_revision: false } : null)
    );
    setCompletedStages(['extract', 'retrieve', 'specialist', 'reviewer', 'cmo', 'plan_next']);
  }, [reset]);

  return {
    status,
    currentStage,
    completedStages,
    phenotypes,
    candidates,
    ranking,
    nextSteps,
    opinions,
    reviewInfo,
    clarifyingQuestions,
    clarifyLatencyMs,
    citationReport,
    patientOnsetBucket,
    setPatientOnsetBucket,
    error,
    threadId,
    elapsed,
    analyze,
    answerClarifier,
    loadSavedSession,
    cancel,
    reset,
  };
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}
