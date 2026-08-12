import React, { useState, useEffect, useRef } from 'react';

export interface HandoffHudProps {
  onTriggerHandoff?: () => Promise<void> | void;
  sourceId?: string;
  targetId?: string;
  sourceAgent?: string;
  targetAgent?: string;
}

export const HandoffHud: React.FC<HandoffHudProps> = ({
  onTriggerHandoff,
  sourceId = 'pane-1',
  targetId = 'pane-2',
  sourceAgent = 'agy',
  targetAgent = 'claude',
}) => {
  const [handoffStatus, setHandoffStatus] = useState<string | null>(null);
  const [isPending, setIsPending] = useState<boolean>(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      await onTriggerHandoff();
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

  return (
    <div className="act-handoff-hud">
      <div className="hud-pipeline-info">
        <span className="hud-label">Pipeline Flow:</span>
        <span className="hud-node source">
          <strong>{sourceId} ({sourceAgent})</strong>
        </span>
        <span className="hud-arrow">⟶</span>
        <span className="hud-node target">
          <strong>{targetId} ({targetAgent})</strong>
        </span>
      </div>

      <div className="hud-actions">
        {handoffStatus && <span className="hud-status-msg">{handoffStatus}</span>}
        <button
          className="btn-handoff-trigger"
          onClick={handleHandoff}
          disabled={isPending}
        >
          {isPending ? 'Transferring...' : 'Handoff Session ⚡'}
        </button>
      </div>
    </div>
  );
};

export default HandoffHud;
