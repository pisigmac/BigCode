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
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSession, setSelectedSession] = useState('');
  const [stats, setStats] = useState<{ total: number; byKind: Record<string, number> }>({ total: 0, byKind: {} });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = async (filter = kind) => {
    setIsRefreshing(true);
    try {
      const qs = filter ? `?kind=${encodeURIComponent(filter)}` : '';
      const [logRes, statRes] = await Promise.all([
        authFetch(`/api/logs${qs}`),
        authFetch('/api/logs/stats'),
      ]);
      const logData = await logRes.json();
      const statData = await statRes.json();
      if (logData.success) setLogs(logData.logs || []);
      if (statData.success) setStats({ total: statData.total || 0, byKind: statData.byKind || {} });
    } catch (e) {
      console.error('Failed to load audit logs:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    // Auto-refresh logs every 4 seconds to capture active executions
    const timer = setInterval(() => load(), 4000);
    return () => clearInterval(timer);
  }, [kind]);

  const uniqueSessions = Array.from(new Set(logs.map((l) => l.sessionId).filter(Boolean))) as string[];

  const filteredLogs = logs.filter((log) => {
    const term = searchTerm.toLowerCase();
    const cmd = (log.command || '').toLowerCase();
    const det = (log.details || '').toLowerCase();
    const matchesSearch = cmd.includes(term) || det.includes(term);
    const matchesSession = !selectedSession || log.sessionId === selectedSession;
    return matchesSearch && matchesSession;
  });

  const getAgentColor = (agent: string | null): string => {
    if (!agent) return '#484f58';
    switch (agent.toLowerCase()) {
      case 'bash': return '#2ea44f';
      case 'claude': return '#d29922';
      case 'antigravity': return '#2188ff';
      case 'kimi': return '#8957e5';
      case 'gemini': return '#da3637';
      default: return '#db6d28';
    }
  };

  const getKindBadge = (kind: string) => {
    let bg = '#21262d';
    let color = '#c9d1d9';
    let label = kind;

    if (kind.includes('EXEC')) {
      bg = 'rgba(56, 139, 253, 0.15)';
      color = '#58a6ff';
      label = 'EXEC';
    } else if (kind.includes('INTERCEPT')) {
      bg = 'rgba(240, 136, 62, 0.15)';
      color = '#f0883e';
      label = 'INTERCEPT';
    } else if (kind.includes('AUTHORIZE')) {
      bg = 'rgba(46, 164, 79, 0.15)';
      color = '#3fb950';
      label = 'ALLOWED';
    } else if (kind.includes('DENY') || kind.includes('BLOCK')) {
      bg = 'rgba(248, 81, 73, 0.15)';
      color = '#ff7b72';
      label = 'BLOCKED';
    }

    return (
      <span
        style={{
          backgroundColor: bg,
          color: color,
          padding: '2px 8px',
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 600,
          border: `1px solid ${color}33`,
        }}
      >
        {label}
      </span>
    );
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 13, 20, 0.85)',
        backdropFilter: 'blur(4px)',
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
          width: 1100,
          maxWidth: '96%',
          height: 700,
          background: '#0d1117',
          border: '1px solid #30363d',
          borderRadius: 12,
          display: 'flex',
          flexDirection: 'column',
          color: '#e6edf3',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid #30363d',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#161b22',
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
          }}
        >
          <div>
            <h3 style={{ margin: 0, color: '#58a6ff', fontSize: '18px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              📊 Command Cockpit Audit Logs
              {isRefreshing && <span style={{ fontSize: '12px', color: '#8b949e', fontWeight: 'normal' }}>(Refreshing...)</span>}
            </h3>
            <div style={{ fontSize: 12, color: '#8b949e', marginTop: '2px' }}>
              Real-time audit trails of all executed command line scripts, security intercepts, and agent handoffs.
            </div>
          </div>
          <button
            className="btn-action"
            onClick={onClose}
            style={{
              padding: '6px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            Close Logs ✕
          </button>
        </div>

        {/* Filters and Search Bar */}
        <div
          style={{
            padding: '16px 24px',
            background: '#161b22',
            borderBottom: '1px solid #30363d',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Kind Toggles */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#8b949e', marginRight: '8px' }}>Event Categories:</span>
            <button
              style={{
                background: kind === '' ? '#21262d' : 'transparent',
                border: '1px solid #30363d',
                color: kind === '' ? '#58a6ff' : '#8b949e',
                padding: '4px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
              }}
              onClick={() => setKind('')}
            >
              All Events ({stats.total})
            </button>
            {Object.keys(stats.byKind).map((k) => (
              <button
                key={k}
                style={{
                  background: kind === k ? '#21262d' : 'transparent',
                  border: '1px solid #30363d',
                  color: kind === k ? '#58a6ff' : '#8b949e',
                  padding: '4px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
                onClick={() => setKind(k)}
              >
                {k} ({stats.byKind[k]})
              </button>
            ))}
          </div>

          {/* Search Inputs */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="🔍 Search command line text or details..."
                style={{
                  width: '100%',
                  background: '#0d1117',
                  border: '1px solid #30363d',
                  borderRadius: '6px',
                  padding: '8px 12px 8px 32px',
                  color: '#e6edf3',
                  fontSize: '13px',
                }}
              />
              <span style={{ position: 'absolute', left: '10px', top: '9px', color: '#8b949e' }}></span>
            </div>

            {/* Session Select Filter */}
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              style={{
                background: '#0d1117',
                border: '1px solid #30363d',
                borderRadius: '6px',
                padding: '8px 12px',
                color: '#e6edf3',
                fontSize: '13px',
                minWidth: '180px',
              }}
            >
              <option value="">All Terminal Panes</option>
              {uniqueSessions.map((sId) => (
                <option key={sId} value={sId}>
                  🖥️ {sId}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Detailed Logs Grid */}
        <div style={{ flex: 1, overflow: 'auto', padding: '0 24px 24px' }}>
          {filteredLogs.length === 0 ? (
            <div style={{ color: '#8b949e', padding: '40px 0', textAlign: 'center', fontSize: '14px', fontStyle: 'italic' }}>
              No matching logged events found. Commands executed in split terminals will stream here automatically.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '16px', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #30363d', color: '#8b949e', textAlign: 'left' }}>
                  <th style={{ padding: '12px 8px', fontWeight: 600 }}>Timestamp</th>
                  <th style={{ padding: '12px 8px', fontWeight: 600 }}>Terminal</th>
                  <th style={{ padding: '12px 8px', fontWeight: 600 }}>Agent</th>
                  <th style={{ padding: '12px 8px', fontWeight: 600 }}>Action</th>
                  <th style={{ padding: '12px 8px', fontWeight: 600 }}>Executed Script / Command Details</th>
                  <th style={{ padding: '12px 8px', fontWeight: 600, width: '40px' }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((row) => (
                  <tr
                    key={row.id}
                    style={{
                      borderBottom: '1px solid #21262d',
                      background: row.kind.includes('BLOCK') ? 'rgba(248, 81, 73, 0.03)' : 'transparent',
                    }}
                  >
                    {/* Timestamp */}
                    <td style={{ padding: '12px 8px', color: '#8b949e', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                      {new Date(row.timestamp).toLocaleTimeString()}
                    </td>

                    {/* Session ID */}
                    <td style={{ padding: '12px 8px', color: '#58a6ff', fontWeight: 500, fontFamily: 'monospace' }}>
                      {row.sessionId || '-'}
                    </td>

                    {/* Agent Badge */}
                    <td style={{ padding: '12px 8px' }}>
                      {row.agent ? (
                        <span
                          style={{
                            backgroundColor: getAgentColor(row.agent),
                            color: '#ffffff',
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            textTransform: 'uppercase',
                          }}
                        >
                          {row.agent}
                        </span>
                      ) : (
                        <span style={{ color: '#8b949e' }}>-</span>
                      )}
                    </td>

                    {/* Event Kind Badge */}
                    <td style={{ padding: '12px 8px' }}>
                      {getKindBadge(row.kind)}
                    </td>

                    {/* Script Code Box */}
                    <td style={{ padding: '12px 8px' }}>
                      <div
                        style={{
                          background: '#161b22',
                          border: '1px solid #30363d',
                          borderRadius: '6px',
                          padding: '6px 12px',
                          fontFamily: 'Consolas, "Liberation Mono", Menlo, monospace',
                          fontSize: '12px',
                          color: '#e6edf3',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-all',
                          maxHeight: '80px',
                          overflowY: 'auto',
                        }}
                      >
                        {row.command || row.details}
                      </div>
                    </td>

                    {/* Copy Icon Action */}
                    <td style={{ padding: '12px 8px', textAlign: 'center' }}>
                      <button
                        title="Copy command to clipboard"
                        onClick={() => handleCopyText(row.command || row.details)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#8b949e',
                          cursor: 'pointer',
                          fontSize: '14px',
                          padding: '4px',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#58a6ff'}
                        onMouseLeave={(e) => e.currentTarget.style.color = '#8b949e'}
                      >
                        📋
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default LogsModal;
