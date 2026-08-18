import React, { useState, useEffect } from 'react';

interface RoiAnalyticsModalProps {
  onClose: () => void;
}

export const RoiAnalyticsModal: React.FC<RoiAnalyticsModalProps> = ({ onClose }) => {
  const [stats, setStats] = useState<any>({
    totalCommands: 0,
    interceptedCount: 0,
    handoffCount: 0,
    hoursSaved: 0,
    agentsUsed: {} as Record<string, number>,
  });

  const getAuthToken = (): string =>
    (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

  useEffect(() => {
    const token = getAuthToken();
    const headers = token ? { 'X-ACT-Token': token } : {};
    Promise.all([
      fetch('/api/logs/stats', { headers, credentials: 'same-origin' }).then((r) => r.json()),
      fetch('/api/logs', { headers, credentials: 'same-origin' }).then((r) => r.json()),
    ])
      .then(([statData, logData]) => {
        const byKind = statData.byKind || {};
        const commands = byKind.COMMAND_EXEC || 0;
        const intercepts = (byKind.COMMAND_INTERCEPT || 0) + (byKind.COMMAND_DENY || 0);
        const handoffs = byKind.HANDOFF || 0;
        const agentCounts: Record<string, number> = {};
        for (const row of logData.logs || []) {
          if (row.agent) agentCounts[row.agent] = (agentCounts[row.agent] || 0) + 1;
        }
        setStats({
          totalCommands: commands,
          interceptedCount: intercepts,
          handoffCount: handoffs,
          hoursSaved: Number(((commands * 2.5) / 60).toFixed(1)),
          agentsUsed: agentCounts,
        });
      })
      .catch(() => {});
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '720px',
          maxWidth: '90%',
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: '12px',
          padding: '24px',
          boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
          color: '#c9d1d9',
          fontFamily: 'system-ui, sans-serif',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '24px' }}>📊</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '20px', color: '#58a6ff' }}>
                AI Productivity & ROI Analytics
              </h3>
              <span style={{ fontSize: '12px', color: '#8b949e' }}>
                Executive summary of developer speedup, agent workload, and security guardrails
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: '18px' }}
          >
            ✕
          </button>
        </div>

        {/* 4 Stat Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px' }}>
          <div style={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#58a6ff' }}>{stats.totalCommands}</div>
            <div style={{ fontSize: '11px', color: '#8b949e', marginTop: '4px' }}>AI Commands Run</div>
          </div>

          <div style={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#3fb950' }}>{stats.hoursSaved}h</div>
            <div style={{ fontSize: '11px', color: '#8b949e', marginTop: '4px' }}>Developer Time Saved</div>
          </div>

          <div style={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#d29922' }}>{stats.interceptedCount}</div>
            <div style={{ fontSize: '11px', color: '#8b949e', marginTop: '4px' }}>Destructive Blocks</div>
          </div>

          <div style={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#bc8cff' }}>{stats.handoffCount}</div>
            <div style={{ fontSize: '11px', color: '#8b949e', marginTop: '4px' }}>Agent Handoffs</div>
          </div>
        </div>

        {/* Agent Distribution Breakdown */}
        <div style={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '16px', marginBottom: '24px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#c9d1d9' }}>
            Agent Workload Distribution
          </h4>

          {Object.keys(stats.agentsUsed).length === 0 && (
            <div style={{ fontSize: '12px', color: '#8b949e' }}>No agent-tagged commands logged yet.</div>
          )}
          {Object.entries(stats.agentsUsed).map(([agent, count]: any) => {
            const percentage = stats.totalCommands ? Math.round((count / stats.totalCommands) * 100) : 0;
            return (
              <div key={agent} style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{agent}</span>
                  <span style={{ color: '#8b949e' }}>{count} tasks ({percentage}%)</span>
                </div>
                <div style={{ height: '6px', background: '#21262d', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${percentage}%`, height: '100%', background: '#58a6ff' }} />
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onClose}
          style={{
            width: '100%',
            background: '#238636',
            border: 'none',
            color: '#ffffff',
            padding: '10px',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '14px',
          }}
        >
          Close Analytics Dashboard
        </button>
      </div>
    </div>
  );
};
