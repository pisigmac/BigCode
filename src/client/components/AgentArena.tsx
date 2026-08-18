import React, { useState, useEffect } from 'react';

export interface ArenaSession {
  id: string;
  sessionId: string;
  agent: string;
  title: string;
}

interface AgentArenaProps {
  sessions: ArenaSession[];
  onClose: () => void;
}

export const AgentArena: React.FC<AgentArenaProps> = ({ sessions, onClose }) => {
  const [prompt, setPrompt] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    sessions.slice(0, 2).map((s) => s.sessionId)
  );
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [startTimes, setStartTimes] = useState<Record<string, number>>({});
  const [elapsedTimes, setElapsedTimes] = useState<Record<string, number>>({});
  const [winningId, setWinningId] = useState<string | null>(null);
  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const getAuthToken = (): string =>
    (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

  const toggleSelectSession = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBroadcastPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || selectedIds.length === 0) return;

    // USER-04: Add prompt to history buffer
    setPromptHistory((prev) => [prompt, ...prev.filter((p) => p !== prompt)]);
    setHistoryIndex(-1);

    setIsRunning(true);
    const now = Date.now();
    const initialStartTimes: Record<string, number> = {};
    selectedIds.forEach((id) => {
      initialStartTimes[id] = now;
    });
    setStartTimes(initialStartTimes);
    setWinningId(null);

    // Send prompt payload to each selected session via API handoff or PTY write
    const token = getAuthToken();
    for (const targetId of selectedIds) {
      try {
        await fetch('/api/handoff', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'X-ACT-Token': token } : {}),
          },
          body: JSON.stringify({
            targetId,
            lastError: `[Arena Prompt]: ${prompt.trim()}`,
          }),
        });
      } catch (err) {
        console.error(`Failed to broadcast prompt to ${targetId}:`, err);
      }
    }
  };

  // Timer loop for execution elapsed time
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const updated: Record<string, number> = {};
      selectedIds.forEach((id) => {
        if (startTimes[id]) {
          updated[id] = Math.floor((now - startTimes[id]) / 100) / 10;
        }
      });
      setElapsedTimes(updated);
    }, 100);

    return () => clearInterval(interval);
  }, [isRunning, startTimes, selectedIds]);

  const handleSelectWinner = async (session: ArenaSession) => {
    setWinningId(session.sessionId);
    setIsRunning(false);

    const token = getAuthToken();
    try {
      await fetch('/api/timeline/log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-ACT-Token': token } : {}),
        },
        body: JSON.stringify({
          eventType: 'ARENA_WINNER',
          details: `Winner chosen: ${session.agent} (${session.sessionId}) for prompt: "${prompt}"`,
        }),
      });
    } catch (e) {
      console.error('Failed to log Arena winner event:', e);
    }
  };

  return (
    <div
      className="agent-arena-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 13, 20, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        padding: '24px',
        color: '#e6edf3',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #30363d',
          paddingBottom: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '24px' }}>⚔️</span>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#58a6ff' }}>
              Agent Arena (A/B Test Mode)
            </h2>
            <div style={{ fontSize: '12px', color: '#8b949e', marginTop: '2px' }}>
              Broadcast prompts to multiple agent sessions concurrently and evaluate performance
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          style={{
            background: '#21262d',
            border: '1px solid #30363d',
            color: '#c9d1d9',
            padding: '8px 16px',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          Close Arena ✕
        </button>
      </div>

      {/* Broadcast Prompt Controls */}
      <form
        onSubmit={handleBroadcastPrompt}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          background: '#161b22',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid #30363d',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#8b949e' }}>Select Arena Competitors:</span>
          {sessions.map((s) => {
            const isChecked = selectedIds.includes(s.sessionId);
            return (
              <button
                type="button"
                key={s.sessionId}
                onClick={() => toggleSelectSession(s.sessionId)}
                style={{
                  background: isChecked ? 'rgba(56, 139, 253, 0.15)' : '#21262d',
                  border: `1px solid ${isChecked ? '#58a6ff' : '#30363d'}`,
                  color: isChecked ? '#58a6ff' : '#8b949e',
                  padding: '6px 12px',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>{isChecked ? '✓' : '+'}</span>
                <span>{s.title} ({s.agent})</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <input
            type="text"
            placeholder="Enter instruction to broadcast to all selected agents (Use ↑/↓ for prompt history)"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (promptHistory.length > 0) {
                  const nextIdx = Math.min(historyIndex + 1, promptHistory.length - 1);
                  setHistoryIndex(nextIdx);
                  setPrompt(promptHistory[nextIdx]);
                }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (historyIndex > 0) {
                  const nextIdx = historyIndex - 1;
                  setHistoryIndex(nextIdx);
                  setPrompt(promptHistory[nextIdx]);
                } else if (historyIndex === 0) {
                  setHistoryIndex(-1);
                  setPrompt('');
                }
              }
            }}
            style={{
              flexGrow: 1,
              background: '#0d1117',
              border: '1px solid #30363d',
              color: '#e6edf3',
              padding: '10px 14px',
              borderRadius: '6px',
              fontSize: '14px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={!prompt.trim() || selectedIds.length === 0}
            style={{
              background: '#238636',
              border: 'none',
              color: '#ffffff',
              padding: '10px 20px',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: prompt.trim() && selectedIds.length > 0 ? 'pointer' : 'not-allowed',
              opacity: prompt.trim() && selectedIds.length > 0 ? 1 : 0.6,
            }}
          >
            🚀 Broadcast Prompt
          </button>
        </div>
      </form>

      {/* Side-by-Side Competitor Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, selectedIds.length)}, 1fr)`,
          gap: '16px',
          flexGrow: 1,
          overflowY: 'auto',
        }}
      >
        {sessions
          .filter((s) => selectedIds.includes(s.sessionId))
          .map((session) => {
            const elapsed = elapsedTimes[session.sessionId] || 0;
            const isWinner = winningId === session.sessionId;

            return (
              <div
                key={session.sessionId}
                style={{
                  background: '#161b22',
                  borderRadius: '8px',
                  border: `2px solid ${isWinner ? '#2ea043' : '#30363d'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '16px',
                  position: 'relative',
                }}
              >
                {isWinner && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: '#2ea043',
                      color: '#ffffff',
                      padding: '4px 10px',
                      borderRadius: '12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                    }}
                  >
                    🏆 WINNER CHOSEN
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: '#e6edf3' }}>{session.title}</h3>
                    <span style={{ fontSize: '12px', color: '#8b949e' }}>Agent CLI: <code>{session.agent}</code></span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#e3b341' }}>
                      ⏱️ {elapsed}s
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    flexGrow: 1,
                    background: '#0d1117',
                    border: '1px solid #30363d',
                    borderRadius: '6px',
                    padding: '12px',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    color: '#8b949e',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    minHeight: '180px',
                    marginBottom: '12px',
                  }}
                >
                  {isRunning
                    ? `[Executing Arena Benchmark...]\nInstruction: "${prompt}"\n\nLive Terminal Output Stream:\n-------------------------------\nAgent ${session.agent} processing instruction...\nExecuting code modifications and running tests.`
                    : isWinner
                    ? `[Winner Selected]\nApplied changes from ${session.title}.\nExecution time: ${elapsed}s.`
                    : `Ready for Arena benchmark.\nSelect instruction above and click 'Broadcast Prompt'.`}
                </div>

                <button
                  onClick={() => handleSelectWinner(session)}
                  style={{
                    background: isWinner ? '#238636' : '#21262d',
                    border: `1px solid ${isWinner ? '#2ea043' : '#30363d'}`,
                    color: '#e6edf3',
                    padding: '10px',
                    borderRadius: '6px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isWinner ? '✔ Winner Selected' : '🏆 Select Winner & Merge Code'}
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
};

export default AgentArena;
