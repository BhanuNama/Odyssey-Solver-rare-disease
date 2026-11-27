import { useState, useEffect } from 'react';
import { Server, Database, Cpu } from 'lucide-react';
import { checkHealth } from '../utils/api';

const SERVICE_ICONS = {
  api: Server,
  neo4j: Database,
  llm: Cpu,
};

export default function HealthStatus() {
  const [health, setHealth] = useState({ api: 'unknown', neo4j: 'unknown', llm: 'unknown' });

  useEffect(() => {
    const check = () => checkHealth().then(setHealth);
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatus = (val) => {
    if (val === 'ok' || val === 'local-cache' || val === 'deterministic-fallback') return 'ok';
    if (val === 'unknown' || val === 'not configured') return 'unknown';
    return 'error';
  };

  return (
    <div className="flex flex-col gap-xs">
      {['api', 'neo4j', 'llm'].map((key) => {
        const Icon = SERVICE_ICONS[key] || Server;
        const status = getStatus(health[key]);
        return (
          <div key={key} className="flex items-center justify-between text-xs" style={{ padding: '4px 0' }}>
            <div className="flex items-center gap-xs">
              <Icon size={12} className="text-muted" />
              <span style={{ fontWeight: 700, color: 'var(--ink-secondary)' }}>{key.toUpperCase()}</span>
            </div>
            <div className="flex items-center gap-xs">
              <span className={`status-dot ${status}`} />
              <span className="mono text-muted" style={{ fontSize: '0.68rem' }}>{health[key]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
