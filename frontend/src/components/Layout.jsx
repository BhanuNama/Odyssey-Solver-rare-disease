import { useState } from 'react';
import {
  Dna,
  Plus,
  History,
  ArrowLeft,
  Layers,
  Users,
  Network,
  BarChart3,
  X,
  Download,
  ShieldCheck,
} from 'lucide-react';
import HealthStatus from './HealthStatus';
import CaseHistory from './CaseHistory';

export default function Layout({
  children,
  cases,
  onSelectCase,
  activeCaseId,
  onClearCases,
  onNewCase,
  onBackToLanding,
  activeTab,
  onTabChange,
  rankingCount = 0,
  opinionsCount = 0,
  citationReport = null,
  hasResults = false,
  onExportPhenopacket,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectAndClose = (c) => {
    onSelectCase(c);
    setDrawerOpen(false);
  };

  return (
    <div className="studio-shell">
      <div className="vellum-backdrop" />

      {/* ── Slide-Over Case History & Telemetry Drawer ────────────── */}
      <div
        className={`drawer-backdrop${drawerOpen ? ' open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside className={`drawer-panel${drawerOpen ? ' open' : ''}`}>
        <div className="paper-sheet-header" style={{ padding: '16px 18px' }}>
          <div className="flex items-center gap-sm">
            <div className="brand-emblem" style={{ width: 32, height: 32, borderRadius: 9 }}>
              <Dna size={16} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>Case Dossiers</div>
              <div className="text-xs text-muted">Saved sessions &amp; system telemetry</div>
            </div>
          </div>
          <button
            className="btn-ink btn-ink-ghost btn-sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close drawer"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 18px', flex: 1, overflowY: 'auto' }}>
          <button
            className="btn-ink btn-ink-primary w-full"
            style={{ marginBottom: 14 }}
            onClick={() => {
              onNewCase();
              setDrawerOpen(false);
            }}
          >
            <Plus size={15} />
            <span>New Clinical Case</span>
          </button>

          <CaseHistory
            cases={cases}
            onSelect={handleSelectAndClose}
            activeId={activeCaseId}
            onClear={onClearCases}
          />
        </div>

        <div style={{ padding: '14px 18px', borderTop: '1px solid var(--line-hairline)', background: 'var(--paper-canvas)', borderRadius: '0 0 26px 26px' }}>
          <div className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            Infrastructure Status
          </div>
          <HealthStatus />
        </div>
      </aside>

      {/* ── Floating Top Command Bar (Full-Width Workspace!) ─────── */}
      <header className="studio-topbar">
        <div className="studio-topbar-inner">
          <div className="flex items-center gap-md">
            <div className="brand-mark" onClick={onBackToLanding} title="Return to overview">
              <div className="brand-emblem" style={{ width: 34, height: 34, borderRadius: 9 }}>
                <Dna size={17} />
              </div>
              <span className="brand-wordmark" style={{ fontSize: '1.05rem' }}>
                Odyssey-<em>Dx</em>
              </span>
            </div>

            <button
              className="btn-ink btn-ink-paper btn-sm"
              onClick={() => setDrawerOpen(true)}
              title="Open saved cases & system status"
            >
              <History size={14} />
              <span>Cases ({cases?.length || 0})</span>
            </button>
          </div>

          {/* Center Navigation Tabs */}
          <div className="studio-tabs" role="tablist">
            <button
              className={`studio-tab${activeTab === 'overview' ? ' active' : ''}`}
              onClick={() => onTabChange('overview')}
            >
              <Layers size={14} />
              <span>Clinical Studio</span>
              {rankingCount > 0 && (
                <span className="tag-pill tag-cobalt" style={{ padding: '1px 6px', fontSize: '0.65rem' }}>
                  {rankingCount}
                </span>
              )}
            </button>
            <button
              className={`studio-tab${activeTab === 'debate' ? ' active' : ''}`}
              onClick={() => onTabChange('debate')}
            >
              <Users size={14} />
              <span>Specialist Board</span>
              {opinionsCount > 0 && (
                <span className="tag-pill tag-emerald" style={{ padding: '1px 6px', fontSize: '0.65rem' }}>
                  {opinionsCount}
                </span>
              )}
            </button>
            <button
              className={`studio-tab${activeTab === 'graph' ? ' active' : ''}`}
              onClick={() => onTabChange('graph')}
            >
              <Network size={14} />
              <span>Knowledge Graph</span>
            </button>
            <button
              className={`studio-tab${activeTab === 'benchmarks' ? ' active' : ''}`}
              onClick={() => onTabChange('benchmarks')}
            >
              <BarChart3 size={14} />
              <span>Benchmarks</span>
            </button>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-sm">
            {citationReport && (
              <span className="tag-pill tag-emerald">
                <ShieldCheck size={12} />
                <span>{Math.round((citationReport.grounding_rate ?? 1) * 100)}% Verified</span>
              </span>
            )}
            {hasResults && onExportPhenopacket && (
              <button className="btn-ink btn-ink-paper btn-sm" onClick={onExportPhenopacket}>
                <Download size={13} />
                <span>Export Phenopacket</span>
              </button>
            )}
            <button className="btn-ink btn-ink-ghost btn-sm" onClick={onBackToLanding}>
              <ArrowLeft size={14} />
              <span>Overview</span>
            </button>
          </div>
        </div>
      </header>

      <main className="studio-canvas">
        {children}
      </main>
    </div>
  );
}
