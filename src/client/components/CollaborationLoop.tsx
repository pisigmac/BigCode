import React, { useState, useEffect } from 'react';

export interface CollaborationConfig {
  enabled: boolean;
  autoPipe: boolean;
  sourceAgent: string;
  targetAgent: string;
  iterationCount: number;
  intervalSeconds: number;
  status: 'ACTIVE' | 'PAUSED' | 'OFF';
}

export function createDefaultCollaborationConfig(): CollaborationConfig {
  return {
    enabled: true,
    autoPipe: true,
    sourceAgent: 'agy',
    targetAgent: 'claude',
    iterationCount: 0,
    intervalSeconds: 10,
    status: 'ACTIVE',
  };
}

export function formatContextPipeline(
  source: string,
  target: string,
  iterations: number,
  autoPipe: boolean
): string {
  const safeSource = source || 'unknown';
  const safeTarget = target || 'unknown';
  const count = Math.max(0, iterations || 0);
  const pipeState = autoPipe ? 'ENABLED' : 'DISABLED';
  return `[Collaboration Pipeline]: ${safeSource} ➔ ${safeTarget} | Iterations: ${count} | Auto-Pipe: ${pipeState}`;
}

export function formatCollaborationConfig(config: CollaborationConfig): string {
  const status = config.enabled ? (config.autoPipe ? 'ACTIVE' : 'PAUSED') : 'OFF';
  return `[Cooperative Loop] Status: ${status} | Route: ${config.sourceAgent} -> ${config.targetAgent} | Iterations: ${config.iterationCount} | Auto-Pipe: ${config.autoPipe ? 'ON' : 'OFF'}`;
}

export const CollaborationLoop: React.FC = () => {
  const [config, setConfig] = useState<CollaborationConfig>(createDefaultCollaborationConfig());
  const [lastPipedAt, setLastPipedAt] = useState<string | null>(null);

  // Auto loop timer when enabled and autoPipe is ON
  useEffect(() => {
    if (!config.enabled || !config.autoPipe) return;

    const timer = setInterval(() => {
      setConfig((prev) => ({
        ...prev,
        iterationCount: prev.iterationCount + 1,
      }));
      setLastPipedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, config.intervalSeconds * 1000);

    return () => clearInterval(timer);
  }, [config.enabled, config.autoPipe, config.intervalSeconds]);

  const toggleEnabled = () => {
    setConfig((prev) => {
      const nextEnabled = !prev.enabled;
      return {
        ...prev,
        enabled: nextEnabled,
        status: nextEnabled ? (prev.autoPipe ? 'ACTIVE' : 'PAUSED') : 'OFF',
      };
    });
  };

  const toggleAutoPipe = () => {
    setConfig((prev) => {
      const nextAutoPipe = !prev.autoPipe;
      return {
        ...prev,
        autoPipe: nextAutoPipe,
        status: prev.enabled ? (nextAutoPipe ? 'ACTIVE' : 'PAUSED') : 'OFF',
      };
    });
  };

  const handleStepIteration = () => {
    setConfig((prev) => ({
      ...prev,
      iterationCount: prev.iterationCount + 1,
    }));
    setLastPipedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  };

  const handleResetIterations = () => {
    setConfig((prev) => ({
      ...prev,
      iterationCount: 0,
    }));
  };

  const currentStatus = config.enabled
    ? config.autoPipe
      ? 'ACTIVE'
      : 'PAUSED'
    : 'OFF';

  return (
    <div className="sidebar-section collaboration-loop-section">
      <div className="loop-card-header">
        <div className="sidebar-section-title" style={{ margin: 0 }}>
          Cooperative Autopilot
        </div>
        <div className="loop-toggle-wrapper">
          <span className={`status-dot ${currentStatus === 'ACTIVE' ? '' : currentStatus === 'PAUSED' ? 'connecting' : 'disconnected'}`}></span>
          <button
            className={`btn-loop-toggle ${config.enabled ? 'active' : ''}`}
            onClick={toggleEnabled}
            title={config.enabled ? 'Turn Autopilot Loop OFF' : 'Turn Autopilot Loop ON'}
          >
            {config.enabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="loop-card-body">
        {/* Auto-Pipe Status Indicator */}
        <div className="loop-status-row">
          <div className="loop-status-indicator">
            <span className="loop-label">Auto-Pipe:</span>
            <span className={`badge-autopipe ${config.autoPipe ? 'enabled' : 'disabled'}`}>
              {config.autoPipe ? 'ENABLED' : 'MANUAL'}
            </span>
          </div>
          <button
            className="btn-autopipe-toggle"
            onClick={toggleAutoPipe}
            disabled={!config.enabled}
          >
            {config.autoPipe ? 'Pause Auto' : 'Resume Auto'}
          </button>
        </div>

        {/* Pipeline Route Indicator */}
        <div className="loop-route-display">
          <span className="route-agent source">{config.sourceAgent}</span>
          <span className="route-arrow">➔</span>
          <span className="route-agent target">{config.targetAgent}</span>
        </div>

        {/* Iteration Counter */}
        <div className="loop-iteration-container">
          <div className="iteration-count-badge">
            <span className="iteration-label">Iterations</span>
            <span className="iteration-number">{config.iterationCount}</span>
          </div>
          <div className="iteration-actions">
            <button
              className="btn-loop-step"
              onClick={handleStepIteration}
              disabled={!config.enabled}
              title="Trigger single iteration step"
            >
              +1 Step
            </button>
            <button
              className="btn-loop-reset"
              onClick={handleResetIterations}
              title="Reset iteration counter"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Pipeline Details / Status Footer */}
        <div className="loop-pipeline-status">
          <div className="pipeline-format-preview">
            <code>{formatContextPipeline(config.sourceAgent, config.targetAgent, config.iterationCount, config.autoPipe)}</code>
          </div>
          {lastPipedAt && (
            <div className="last-piped-info">
              Last auto-pipe: {lastPipedAt}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CollaborationLoop;
