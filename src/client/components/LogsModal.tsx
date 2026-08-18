import React, { useEffect, useState } from 'react';
import { authFetch } from '../utils/auth.ts';

interface LogRow {
  id: number;
  timestamp: string;
  kind: string;
  userLogin: string | null;
  sessionId: string | null;
  agent: string | null;
  command: string | null;
  details: string;
}

interface LogsModalProps {
  onClose: () => void;
}

export const LogsModal: React.FC<LogsModalProps> = ({ onClose }) => {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [kind, setKind] = useState('');
  const [stats, setStats] = useState<{ total: number; byKind: Record<string, number> }>({ total: 0, byKind: {} });

  const load = async (filter = kind) => {
    const qs = filter ? `?kind=${encodeURIComponent(filter)}` : '';
    const [logRes, statRes] = await Promise.all([
      authFetch(`/api/logs${qs}`),
      authFetch('/api/logs/stats'),
    ]);
    const logData = await logRes.json();
    const statData = await statRes.json();
    if (logData.success) setLogs(logData.logs || []);
    if (statData.success) setStats({ total: statData.total || 0, byKind: statData.byKind || {} });
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 920,
          maxWidth: '96%',
          height: 620,
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: 12,
          display: 'flex',
          flexDirection: 'column',
          color: '#c9d1d9',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #30363d', display: 'flex', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, color: '#58a6ff' }}>Audit log</h3>
            <div style={{ fontSize: 12, color: '#8b949e' }}>{stats.total} events · secrets redacted</div>
          </div>
          <button className="btn-action" onClick={onClose}>Close</button>
        </div>
        <div style={{ padding: '10px 20px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn-action" onClick={() => { setKind(''); load(''); }}>All</button>
          {Object.keys(stats.byKind).map((k) => (
            <button
              key={k}
              className="btn-action"
              onClick={() => {
                setKind(k);
                load(k);
              }}
            >
              {k} ({stats.byKind[k]})
            </button>
          ))}
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: '0 20px 16px', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
          {logs.length === 0 ? (
            <div style={{ color: '#8b949e', padding: 16 }}>No events yet. Commands, intercepts, handoffs, and sign-ins show up here.</div>
          ) : (
            logs.map((row) => (
              <div key={row.id} style={{ borderBottom: '1px solid #21262d', padding: '8px 0' }}>
                <div style={{ color: '#8b949e' }}>
                  {row.timestamp} · <span style={{ color: '#58a6ff' }}>{row.kind}</span>
                  {row.userLogin ? ` · ${row.userLogin}` : ''}
                  {row.agent ? ` · ${row.agent}` : ''}
                </div>
                <div>{row.command || row.details}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
