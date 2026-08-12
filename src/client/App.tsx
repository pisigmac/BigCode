import React, { useState } from 'react';
import { TerminalPane } from './components/TerminalPane.tsx';
import { ContextPins } from './components/ContextPins.tsx';
import { CollaborationLoop } from './components/CollaborationLoop.tsx';
import { HandoffHud } from './components/HandoffHud.tsx';
import { TimeTravelScrubber } from './components/TimeTravelScrubber.tsx';

interface ActivePane {
  id: string;
  sessionId: string;
  agent: string;
  title: string;
}

export const App: React.FC = () => {
  const [panes] = useState<ActivePane[]>([
    { id: 'pane-1', sessionId: 'pane-1', agent: 'agy', title: 'AGY Assistant' },
    { id: 'pane-2', sessionId: 'pane-2', agent: 'claude', title: 'Claude Code' },
  ]);

  const triggerHandoff = async () => {
    const res = await fetch('/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetId: 'pane-2',
        cwd: '/workspace/bigcode',
        gitDiff: 'uncommitted modifications in auth.ts',
        lastError: 'auth.ts:42 signature validation failure',
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Handoff request failed');
    }
  };

  return (
    <div className="act-app">
      <aside className="act-sidebar">
        <div className="sidebar-header">
          <div className="logo-badge">ACT</div>
          <div>
            <h1>ACT Terminal</h1>
            <p>Agent Collaboration</p>
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-title">Active Agents</div>
          <div className="agent-list">
            {panes.map((pane) => (
              <div className="agent-item" key={pane.id}>
                <div className="agent-info">
                  <span className="status-dot"></span>
                  <span className="agent-name">{pane.agent}</span>
                </div>
                <span className="agent-session">{pane.sessionId}</span>
              </div>
            ))}
          </div>
        </div>

        <ContextPins />

        <CollaborationLoop />

        <div className="sidebar-section">
          <div className="sidebar-section-title">Workspace Info</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
            <div><strong>Layout:</strong> Split (2 Panes)</div>
            <div><strong>Server:</strong> localhost:8080</div>
          </div>
        </div>

        <div className="sidebar-footer">
          <span>ACT v1.0.0</span>
          <span>Port 8080</span>
        </div>
      </aside>

      <main className="act-main">
        <header className="top-bar">
          <div className="top-bar-title">
            <span>Agent Collaboration Workspace</span>
          </div>
          <div className="top-bar-actions">
            <button
              className="btn-action"
              onClick={() => window.location.reload()}
            >
              Reconnect All
            </button>
          </div>
        </header>

        <TimeTravelScrubber />

        <div className="terminal-split-wrapper">
          {panes.map((pane) => (
            <TerminalPane
              key={pane.id}
              sessionId={pane.sessionId}
              agent={pane.agent}
              title={pane.title}
            />
          ))}
        </div>

        <HandoffHud onTriggerHandoff={triggerHandoff} />
      </main>
    </div>
  );
};

export default App;
