import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Database, Sparkles } from 'lucide-react';
import { fetchBenchmarks } from '../utils/api';

export default function BenchmarkView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchBenchmarks()
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((e) => {
        setErr(e.message);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="section-card">
        <div className="section-body" style={{ padding: '2.5rem', textAlign: 'center' }}>
          Loading 100-Case Phenopackets benchmark telemetry...
        </div>
      </div>
    );
  }

  if (err || !data?.variants) {
    return (
      <div className="section-card">
        <div className="section-body" style={{ padding: '2.5rem', textAlign: 'center' }}>
          {err || data?.message || 'Benchmark results not generated yet.'}
        </div>
      </div>
    );
  }

  const v2 = data.variants[data.variants.length - 1];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
      <div className="section-card animate-fade-in">
        <div className="section-header">
          <div className="section-title">
            <div className="section-title-icon">
              <BarChart3 size={18} className="text-primary" />
            </div>
            <span>100-Case GA4GH Phenopackets <em>Ablation Benchmark</em></span>
          </div>
          <span className="badge badge-teal flex items-center gap-xs">
            <Database size={12} />
            <span>{data.total_cases} Published Cases</span>
          </span>
        </div>

        <div className="section-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12, marginBottom: 22 }}>
            <MetricCard label="V2 Top-1 Recall" value={`${v2.top1_recall}%`} accent="#4F6EF7" />
            <MetricCard label="V2 Top-3 Recall" value={`${v2.top3_recall}%`} accent="#0d9488" />
            <MetricCard label="V2 Top-5 Recall" value={`${v2.top5_recall}%`} accent="#8b5cf6" />
            <MetricCard label="Mean Reciprocal Rank" value={v2.mrr.toFixed(3)} accent="#2563eb" />
            <MetricCard label="Avg Scoring Latency" value={`${v2.avg_latency_ms} ms`} accent="#16a34a" />
          </div>

          {/* Visual Recall Comparison Bars */}
          <div
            style={{
              background: '#f8faff',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '14px 16px',
              marginBottom: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div className="text-xs font-semibold text-muted uppercase tracking-wider">
              Top-5 Diagnostic Recall Comparison ({data.total_cases} Cases)
            </div>
            {data.variants.map((row, idx) => {
              const isV2 = idx === data.variants.length - 1;
              return (
                <div key={row.engine}>
                  <div className="flex items-center justify-between text-xs" style={{ marginBottom: 4 }}>
                    <span style={{ fontWeight: isV2 ? 700 : 600, color: 'var(--text-primary)' }}>{row.engine}</span>
                    <span className="font-mono" style={{ fontWeight: 700, color: isV2 ? '#4F6EF7' : 'var(--text-secondary)' }}>
                      {row.top5_recall}%
                    </span>
                  </div>
                  <div className="score-bar" style={{ height: 8, background: '#e2e8f0' }}>
                    <div
                      className="score-bar-fill"
                      style={{
                        width: `${row.top5_recall}%`,
                        background: isV2
                          ? 'linear-gradient(90deg, #4F6EF7, #0d9488)'
                          : 'linear-gradient(90deg, #94a3b8, #cbd5e1)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-muted" style={{ marginBottom: 12 }}>
            Criterion: <strong>{data.matching_criterion}</strong> across {data.total_cases} anonymized cases from <code>monarch-initiative/phenopacket-store</code>.
          </p>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '10px 12px' }}>Engine Variant</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-1</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-3</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-5</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>MRR</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Latency</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Citation Grounding</th>
                </tr>
              </thead>
              <tbody>
                {data.variants.map((row, idx) => {
                  const isV2 = idx === data.variants.length - 1;
                  return (
                    <tr
                      key={row.engine}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        background: isV2 ? 'rgba(79, 110, 247, 0.06)' : '#ffffff',
                        fontWeight: isV2 ? 700 : 500,
                      }}
                    >
                      <td style={{ padding: '12px' }}>
                        <div className="flex items-center gap-xs">
                          {isV2 && <Sparkles size={14} className="text-primary" />}
                          <span>{row.engine}</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{row.top1_recall}%</td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{row.top3_recall}%</td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{row.top5_recall}%</td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{row.mrr}</td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
                        <span className="flex items-center justify-center gap-xs">
                          <Clock size={11} className="text-muted" />
                          {row.avg_latency_ms} ms
                        </span>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
                        {row.verified_citations_pct != null ? (
                          <span className="badge badge-green flex items-center justify-center gap-xs" style={{ display: 'inline-flex' }}>
                            <CheckCircle2 size={11} />
                            {row.verified_citations_pct}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, accent }) {
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: '14px 16px',
        boxShadow: 'var(--shadow-xs)',
      }}
    >
      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: accent, marginTop: 3 }}>
        {value}
      </div>
    </div>
  );
}
