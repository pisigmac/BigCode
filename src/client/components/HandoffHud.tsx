import React, { useState, useEffect, useRef } from 'react';

export interface HandoffSessionItem {
  id: string;
  sessionId: string;
  agent: string;
  title: string;
}

export interface HandoffHudProps {
  sessions?: HandoffSessionItem[];
  onTriggerHandoff?: (sourceId: string, targetId: string) => Promise<void> | void;
  sourceId?: string;
  targetId?: string;
}

export interface HandoffHistoryItem {
  timestamp: string;
  sourceAgent: string;
  sourceId: string;
  targetAgent: string;
  targetId: string;
}

export const HandoffHud: React.FC<HandoffHudProps> = ({
  sessions = [],
  onTriggerHandoff,
  sourceId: initialSourceId,
  targetId: initialTargetId,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialSourceId || sessions[0]?.sessionId || 'pane-1'
  );
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    initialTargetId || sessions[sessions.length - 1]?.sessionId || 'pane-2'
  );
  const [handoffStatus, setHandoffStatus] = useState<string | null>(null);
  const [isPending, setIsPending] = useState<boolean>(false);
  const [history, setHistory] = useState<HandoffHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('__BIGCODE_HANDOFF_HISTORY__');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (sessions.length > 0) {
      if (!sessions.some((s) => s.sessionId === selectedSourceId)) {
        setSelectedSourceId(sessions[0].sessionId);
      }
      if (!sessions.some((s) => s.sessionId === selectedTargetId)) {
        setSelectedTargetId(sessions[sessions.length - 1].sessionId);
      }
    }
  }, [sessions]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleHandoff = async () => {
    if (!onTriggerHandoff) return;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    try {
      setIsPending(true);
      setHandoffStatus('Transferring context...');
      await onTriggerHandoff(selectedSourceId, selectedTargetId);
      setHandoffStatus('Handoff complete! ⚡');

      // Record successful handoff in history
      const sourceItem = sessions.find((s) => s.sessionId === selectedSourceId);
      const targetItem = sessions.find((s) => s.sessionId === selectedTargetId);
      const newHistoryItem: HandoffHistoryItem = {
        timestamp: new Date().toLocaleTimeString(),
        sourceAgent: sourceItem ? sourceItem.agent : 'unknown',
        sourceId: selectedSourceId,
        targetAgent: targetItem ? targetItem.agent : 'unknown',
        targetId: selectedTargetId,
      };
      setHistory((prev) => {
        const nextHistory = [newHistoryItem, ...prev].slice(0, 4); // Keep last 4 handoffs
        localStorage.setItem('__BIGCODE_HANDOFF_HISTORY__', JSON.stringify(nextHistory));
        return nextHistory;
      });

      timeoutRef.current = setTimeout(() => {
        setHandoffStatus(null);
      }, 3000);
    } catch (err: any) {
      setHandoffStatus(`Error: ${err?.message || 'Handoff failed'}`);
      timeoutRef.current = setTimeout(() => {
        setHandoffStatus(null);
      }, 4000);
    } finally {
      setIsPending(false);
    }
  };

  const getAgentName = (sessionId: string) => {
    const s = sessions.find((item) => item.sessionId === sessionId);
    return s ? `${s.title} (${s.agent})` : sessionId;
  };

  const handleClearHistory = () => {
    setHistory([]);
    localStorage.removeItem('__BIGCODE_HANDOFF_HISTORY__');
  };

  return (
    <div className="act-handoff-hud" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px 16px', background: '#161b22', borderTop: '1px solid #30363d' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <div className="hud-pipeline-info" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="hud-label" style={{ fontWeight: 600, color: '#8b949e', fontSize: '13px' }}>Handoff Flow:</span>

          {/* Dynamic Source Session Selector */}
          <select
            value={selectedSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            style={{
              background: '#0d1117',
              color: '#58a6ff',
              border: '1px solid #30363d',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            {sessions.map((s) => (
              <option key={s.sessionId} value={s.sessionId}>
                {s.title} ({s.agent})
              </option>
            ))}
          </select>

          <span className="hud-arrow" style={{ color: '#8b949e' }}>⟶</span>

          {/* Dynamic Target Session Selector */}
          <select
            value={selectedTargetId}
            onChange={(e) => setSelectedTargetId(e.target.value)}
            style={{
              background: '#0d1117',
              color: '#8957e5',
              border: '1px solid #30363d',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            {sessions.map((s) => (
              <option key={s.sessionId} value={s.sessionId}>
                {s.title} ({s.agent})
              </option>
            ))}
          </select>
        </div>

        <div className="hud-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {handoffStatus && <span className="hud-status-msg" style={{ fontSize: '12px', color: '#58a6ff' }}>{handoffStatus}</span>}
          <button
            className="btn-handoff-trigger"
            onClick={handleHandoff}
            disabled={isPending || selectedSourceId === selectedTargetId || sessions.length < 2}
            style={{
              background: isPending || selectedSourceId === selectedTargetId || sessions.length < 2 ? '#21262d' : '#238636',
              color: isPending || selectedSourceId === selectedTargetId || sessions.length < 2 ? '#8b949e' : '#ffffff',
              border: '1px solid #30363d',
              borderRadius: '6px',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: isPending || selectedSourceId === selectedTargetId || sessions.length < 2 ? 'not-allowed' : 'pointer',
            }}
          >
            {isPending ? 'Transferring...' : 'Handoff Session ⚡'}
          </button>
        </div>
      </div>

      {/* Visual Handoff Flow History Trail */}
      {history.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#8b949e', borderTop: '1px solid #21262d', paddingTop: '8px', overflowX: 'auto' }}>
          <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>📈</span> Handoff History:
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexGrow: 1 }}>
            {history.map((h, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#0d1117',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  border: '1px solid #30363d',
                  whiteSpace: 'nowrap',
                }}
                title={`Context shared at ${h.timestamp}`}
              >
                <span style={{ color: '#58a6ff', fontWeight: 600, textTransform: 'uppercase' }}>{h.sourceAgent}</span>
                <span style={{ color: '#8b949e' }}>➜</span>
                <span style={{ color: '#3fb950', fontWeight: 600, textTransform: 'uppercase' }}>{h.targetAgent}</span>
              </div>
            ))}
          </div>
          <button
            onClick={handleClearHistory}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ff7b72',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 'bold',
            }}
          >
            Clear History
          </button>
        </div>
      )}
    </div>
  );
};

export default HandoffHud;
