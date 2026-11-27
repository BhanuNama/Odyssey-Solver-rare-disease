import { useState } from 'react';
import { Dna, Plus, ArrowLeft, Shield, Sparkles, BarChart3, Menu, X } from 'lucide-react';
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
  onOpenBenchmarks,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelectAndClose = (c) => {
    onSelectCase(c);
    setSidebarOpen(false);
  };

  return (
    <div className="app-layout">
      <div className="bg-mesh" />
      <div
        className={`sidebar-backdrop${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-header">
          <div className="flex items-center justify-between">
            <div className="sidebar-logo">
              <div className="logo-icon-box">
                <Dna size={21} />
              </div>
              <div>
                <h1 className="sidebar-title">
                  Odyssey-<em>Dx</em>
                </h1>
                <div className="sidebar-subtitle">Bayesian GraphRAG V2</div>
              </div>
            </div>
            <button
              className="btn btn-ghost btn-xs mobile-menu-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="sidebar-content">
          <button
            className="btn btn-primary w-full"
            onClick={() => {
              onNewCase();
              setSidebarOpen(false);
            }}
            style={{ marginBottom: 'var(--space-sm)' }}
          >
            <Plus size={16} style={{ marginRight: 6 }} />
            <span>New Case</span>
          </button>

          {onOpenBenchmarks && (
            <button
              className="btn btn-secondary w-full"
              onClick={() => {
                onOpenBenchmarks();
                setSidebarOpen(false);
              }}
              style={{ marginBottom: 'var(--space-sm)', fontSize: '0.82rem' }}
            >
              <BarChart3 size={14} style={{ marginRight: 6 }} />
              <span>100-Case Benchmarks</span>
            </button>
          )}

          {onBackToLanding && (
            <button
              className="btn btn-ghost w-full"
              onClick={onBackToLanding}
              style={{ marginBottom: 'var(--space-md)', fontSize: '0.82rem' }}
            >
              <ArrowLeft size={14} style={{ marginRight: 6 }} />
              <span>Back to Overview</span>
            </button>
          )}

          <CaseHistory
            cases={cases}
            onSelect={handleSelectAndClose}
            activeId={activeCaseId}
            onClear={onClearCases}
          />
        </div>

        <div className="sidebar-footer">
          <HealthStatus />
          <div className="sidebar-version-badge">
            <Shield size={12} style={{ marginRight: 5, color: 'var(--accent-primary)' }} />
            <span>v2.0 · MICA + Bayesian LR</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="main-header">
          <div className="flex items-center gap-sm">
            <button
              className="btn btn-secondary btn-xs mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={16} />
            </button>
            <Sparkles size={16} className="text-primary" />
            <h2 className="main-header-title">
              Odyssey-Dx <em>Clinical Workbench</em>
            </h2>
          </div>
          <div className="flex items-center gap-md">
            <span className="badge badge-primary-subtle">
              MICA + Bayesian LR + IG
            </span>
            <span className="text-xs text-muted" style={{ display: 'inline-block' }}>
              Research Prototype · Clinician Review Required
            </span>
          </div>
        </header>

        <div className="main-body">
          {children}
        </div>
      </main>
    </div>
  );
}
