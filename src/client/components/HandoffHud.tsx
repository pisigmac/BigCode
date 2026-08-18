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

  return (
    <div className="act-handoff-hud">
      <div className="hud-pipeline-info" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="hud-label">Pipeline Flow:</span>

        {/* Dynamic Source Session Selector */}
        <select
          value={selectedSourceId}
          onChange={(e) => setSelectedSourceId(e.target.value)}
          style={{
            background: 'var(--bg-card)',
            color: 'var(--accent-blue)',
            border: '1px solid var(--border-color)',
            borderRadius: '4px',
            padding: '4px 8px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
            cursor: 'pointer',
          }}
        >
          {sessions.map((s) => (
            <option key={s.sessionId} value={s.sessionId}>
              {s.title} ({s.agent})
            </option>
          ))}
        </select>

        <span className="hud-arrow">⟶</span>

        {/* Dynamic Target Session Selector */}
        <select
          value={selectedTargetId}
          onChange={(e) => setSelectedTargetId(e.target.value)}
          style={{
            background: 'var(--bg-card)',
            color: 'var(--accent-purple)',
            border: '1px solid var(--border-color)',
            borderRadius: '4px',
            padding: '4px 8px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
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

      <div className="hud-actions">
        {handoffStatus && <span className="hud-status-msg">{handoffStatus}</span>}
        <button
          className="btn-handoff-trigger"
          onClick={handleHandoff}
          disabled={isPending || selectedSourceId === selectedTargetId || sessions.length < 2}
        >
          {isPending ? 'Transferring...' : 'Handoff Session ⚡'}
        </button>
      </div>
    </div>
  );
};

export default HandoffHud;
