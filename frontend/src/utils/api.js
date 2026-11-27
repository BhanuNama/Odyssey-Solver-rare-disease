import API_BASE from './constants';

export async function submitDiagnosis(notes, threadId = null, phenotypes = null, onsetFilter = '') {
  const body = { notes };
  if (threadId) body.thread_id = threadId;
  if (phenotypes?.length) body.phenotypes = phenotypes;
  if (onsetFilter) body.onset_filter = onsetFilter;

  const res = await fetch(`${API_BASE}/v1/diagnose`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Diagnosis failed');
  }
  return res.json();
}

export function streamDiagnosis(notes, threadId, onEvent, onError, onComplete, options = {}) {
  const controller = new AbortController();

  (async () => {
    try {
      const body = { notes: notes || '' };
      if (threadId) body.thread_id = threadId;
      if (options.phenotypes?.length) body.phenotypes = options.phenotypes;
      if (options.onsetFilter) body.onset_filter = options.onsetFilter;

      const res = await fetch(`${API_BASE}/v1/diagnose/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || 'Stream failed');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.stage === 'complete') {
                onComplete?.(data);
              } else if (data.stage === 'error') {
                onError?.(new Error(data.detail));
              } else {
                onEvent?.(data);
              }
            } catch {
              // Skip malformed chunk
            }
          }
        }
      }
      onComplete?.({});
    } catch (err) {
      if (err.name !== 'AbortError') {
        onError?.(err);
      }
    }
  })();

  return { abort: () => controller.abort() };
}

export async function clarifyDiagnosis({ presentIds, absentIds, skippedIds = [], onsetFilter = '', topK = 10 }) {
  const res = await fetch(`${API_BASE}/v1/clarify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      present_ids: presentIds,
      absent_ids: absentIds,
      skipped_ids: skippedIds,
      onset_filter: onsetFilter || null,
      top_k: topK,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Clarifier update failed');
  }
  return res.json();
}

export async function fetchVignettes() {
  const res = await fetch(`${API_BASE}/v1/vignettes`);
  if (!res.ok) throw new Error('Failed to fetch vignettes');
  return res.json();
}

export async function parsePhenopacketFile(phenopacket) {
  const res = await fetch(`${API_BASE}/v1/phenopacket/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phenopacket }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Phenopacket parse failed');
  }
  return res.json();
}

export async function exportPhenopacketFile({ caseId, phenotypes, ranking, onsetBucket }) {
  const res = await fetch(`${API_BASE}/v1/phenopacket/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      case_id: caseId || 'odyssey-dx-case',
      phenotypes,
      ranking,
      onset_bucket: onsetBucket || '',
    }),
  });
  if (!res.ok) throw new Error('Phenopacket export failed');
  return res.json();
}

export async function fetchBenchmarks() {
  const res = await fetch(`${API_BASE}/v1/benchmarks`);
  if (!res.ok) throw new Error('Failed to load benchmarks');
  return res.json();
}

export async function getCase(threadId) {
  const res = await fetch(`${API_BASE}/v1/cases/${threadId}`);
  if (!res.ok) throw new Error('Case not found');
  return res.json();
}

export async function checkHealth() {
  try {
    const res = await fetch(`${API_BASE}/v1/health`);
    if (!res.ok) return { api: 'error', neo4j: 'unknown', llm: 'unknown' };
    return res.json();
  } catch {
    return { api: 'error', neo4j: 'unknown', llm: 'unknown' };
  }
}
