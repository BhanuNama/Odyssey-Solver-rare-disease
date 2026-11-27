import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Database, Sparkles } from 'lucide-react';
import { fetchBenchmarks } from '../utils/api';

export default function BenchmarkView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchBenchmarks()
      .then((res) => { setData(res); setLoading(false); })
      .catch((e) => { setErr(e.message); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="paper-sheet">
        <div className="paper-sheet-body" style={{ padding: '2.5rem', textAlign: 'center' }}>
          Loading 100-Case GA4GH Phenopackets benchmark telemetry...
        </div>
      </div>
    );
  }

  if (err || !data?.variants) {
    return (
      <div className="paper-sheet">
        <div className="paper-sheet-body" style={{ padding: '2.5rem', textAlign: 'center' }}>
          {err || data?.message || 'Benchmark results not generated yet.'}
        </div>
      </div>
    );
  }

  const v2 = data.variants[data.variants.length - 1];

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <BarChart3 size={18} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '1.02rem' }}>
            100-Case GA4GH Phenopackets <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.14rem' }}>Ablation Benchmark</span>
          </span>
        </div>
        <span className="tag-pill tag-emerald mono">
          <Database size={11} />
          <span>{data.total_cases} Published Cases</span>
        </span>
      </div>

      <div className="paper-sheet-body flex flex-col gap-lg">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
          <KpiCard label="V2 Top-1 Recall" value={`${v2.top1_recall}%`} color="var(--cobalt)" />
          <KpiCard label="V2 Top-3 Recall" value={`${v2.top3_recall}%`} color="var(--emerald)" />
          <KpiCard label="V2 Top-5 Recall" value={`${v2.top5_recall}%`} color="var(--violet)" />
          <KpiCard label="Mean Reciprocal Rank" value={v2.mrr.toFixed(3)} color="var(--ink-primary)" />
          <KpiCard label="Avg Scoring Latency" value={`${v2.avg_latency_ms} ms`} color="var(--emerald)" />
        </div>

        {/* Visual Recall Comparison */}
        <div style={{ background: 'var(--paper-canvas)', border: '1px solid var(--line-hairline)', borderRadius: 14, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Top-5 Diagnostic Recall Comparison ({data.total_cases} Cases)
          </div>
          {data.variants.map((row, idx) => {
            const isV2 = idx === data.variants.length - 1;
            return (
              <div key={row.engine}>
                <div className="flex items-center justify-between text-xs" style={{ marginBottom: 4 }}>
                  <span style={{ fontWeight: isV2 ? 800 : 600 }}>{row.engine}</span>
                  <span className="mono" style={{ fontWeight: 800, color: isV2 ? 'var(--cobalt)' : 'var(--ink-secondary)' }}>
                    {row.top5_recall}%
                  </span>
                </div>
                <div className="posterior-track" style={{ height: 8 }}>
                  <div
                    className="posterior-fill"
                    style={{
                      width: `${row.top5_recall}%`,
                      background: isV2 ? 'linear-gradient(90deg, #254edb, #0e7c66)' : '#94a3b8',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--line-hairline)', textAlign: 'left', color: 'var(--ink-secondary)' }}>
                <th style={{ padding: '10px 12px' }}>Engine Variant</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-1</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-3</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Top-5</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>MRR</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Latency</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Citations</th>
              </tr>
            </thead>
            <tbody>
              {data.variants.map((row, idx) => {
                const isV2 = idx === data.variants.length - 1;
                return (
                  <tr
                    key={row.engine}
                    style={{
                      borderBottom: '1px solid var(--line-hairline)',
                      background: isV2 ? 'var(--paper-tint-cobalt)' : '#ffffff',
                      fontWeight: isV2 ? 700 : 500,
                    }}
                  >
                    <td style={{ padding: '12px' }}>
                      <div className="flex items-center gap-xs">
                        {isV2 && <Sparkles size={14} className="text-primary" />}
                        <span>{row.engine}</span>
                      </div>
                    </td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>{row.top1_recall}%</td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>{row.top3_recall}%</td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>{row.top5_recall}%</td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>{row.mrr}</td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>
                      <span className="flex items-center justify-center gap-xs">
                        <Clock size={11} className="text-muted" />
                        {row.avg_latency_ms} ms
                      </span>
                    </td>
                    <td className="mono" style={{ padding: '12px', textAlign: 'center' }}>
                      {row.verified_citations_pct != null ? (
                        <span className="tag-pill tag-emerald" style={{ display: 'inline-flex' }}>
                          <CheckCircle2 size={11} />
                          <span>{row.verified_citations_pct}%</span>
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
  );
}

function KpiCard({ label, value, color }) {
  return (
    <div style={{ background: '#ffffff', border: '1px solid var(--line-hairline)', borderRadius: 12, padding: '14px 16px' }}>
      <div className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
      <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 800, color, marginTop: 3 }}>{value}</div>
    </div>
  );
}
