import React, { useState, useEffect } from 'react';

interface RecordedFrame {
  timestamp: string;
  type: string;
  details: string;
}

interface ShowreelRecorderProps {
  onClose: () => void;
}

const getAuthToken = (): string =>
  (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

export const ShowreelRecorder: React.FC<ShowreelRecorderProps> = ({ onClose }) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [frames, setFrames] = useState<RecordedFrame[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (!isRecording) return;

    const fetchTimelineFrames = async () => {
      try {
        const token = getAuthToken();
        const res = await fetch('/api/timeline', {
          headers: token ? { 'X-ACT-Token': token } : {},
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : data.events || [];
          if (list.length > 0) {
            const mapped: RecordedFrame[] = list.map((evt: any) => ({
              timestamp: evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString(),
              type: evt.eventType || evt.event_type || 'COMMAND_EXEC',
              details: typeof evt.details === 'string' ? evt.details : JSON.stringify(evt.details),
            }));
            setFrames((prev) => {
              const existingDetails = new Set(prev.map((f) => f.details));
              const newItems = mapped.filter((m) => !existingDetails.has(m.details));
              return [...prev, ...newItems];
            });
          }
        }
      } catch (e) {
        console.error('Failed to fetch timeline for Showreel:', e);
      }
    };

    fetchTimelineFrames();
    const interval = setInterval(fetchTimelineFrames, 2000);
    return () => clearInterval(interval);
  }, [isRecording]);

  const handleStartRecording = () => {
    setIsRecording(true);
    setStartTime(Date.now());
    setFrames([
      {
        timestamp: new Date().toLocaleTimeString(),
        type: 'RECORDING_STARTED',
        details: 'Showreel Action Recording Session initialized',
      },
    ]);
  };

  const handleStopRecording = () => {
    setIsRecording(false);
    setFrames((prev) => [
      ...prev,
      {
        timestamp: new Date().toLocaleTimeString(),
        type: 'RECORDING_STOPPED',
        details: 'Showreel Action Recording session finalized',
      },
    ]);
  };

  const handleExportMarkdown = () => {
    const markdown = `# ACT Showreel Action Recording & PR Walkthrough

**Generated At:** ${new Date().toLocaleString()}  
**Total Steps Captured:** ${frames.length}

---

## 🚀 Execution Timeline & Actions

${frames
  .map(
    (f, idx) => `### Step ${idx + 1}: ${f.type} (\`${f.timestamp}\`)
\`\`\`text
${f.details}
\`\`\`
`
  )
  .join('\n')}

---

*Exported automatically by ACT (Agent Collaboration Terminal) Showreel Action Recorder.*
`;

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PR_Walkthrough_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="showreel-recorder-overlay"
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
      {/* Header */}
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
          <span style={{ fontSize: '24px' }}>🎬</span>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#58a6ff' }}>
              "Showreel" Action Recorder & PR Generator
            </h2>
            <div style={{ fontSize: '12px', color: '#8b949e', marginTop: '2px' }}>
              Record multi-agent collaboration sessions and export Markdown PR walkthroughs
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
          Close Recorder ✕
        </button>
      </div>

      {/* Control Bar */}
      <div
        style={{
          display: 'flex',
          gap: '12px',
          background: '#161b22',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid #30363d',
          marginBottom: '20px',
          alignItems: 'center',
        }}
      >
        {!isRecording ? (
          <button
            onClick={handleStartRecording}
            style={{
              background: '#cf222e',
              border: 'none',
              color: '#ffffff',
              padding: '10px 20px',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>⏺</span> Start Recording
          </button>
        ) : (
          <button
            onClick={handleStopRecording}
            style={{
              background: '#21262d',
              border: '1px solid #30363d',
              color: '#f85149',
              padding: '10px 20px',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>⏹</span> Stop Recording
          </button>
        )}

        <button
          onClick={handleExportMarkdown}
          disabled={frames.length === 0}
          style={{
            background: '#238636',
            border: 'none',
            color: '#ffffff',
            padding: '10px 20px',
            borderRadius: '6px',
            fontWeight: 600,
            cursor: frames.length > 0 ? 'pointer' : 'not-allowed',
            opacity: frames.length > 0 ? 1 : 0.6,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>📥</span> Export Markdown PR Walkthrough
        </button>

        {isRecording && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', color: '#f85149', fontWeight: 600, fontSize: '13px' }}>
            <span className="pulsing-dot" style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f85149' }}></span>
            RECORDING IN PROGRESS ({frames.length} FRAMES)
          </div>
        )}
      </div>

      {/* Frame Timeline Output */}
      <div
        style={{
          flexGrow: 1,
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: '8px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
        }}
      >
        <h3 style={{ margin: '0 0 16px 0', fontSize: '14px', color: '#8b949e' }}>
          RECORDED SESSION FRAME LOGS ({frames.length})
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {frames.length === 0 ? (
            <div style={{ color: '#8b949e', fontSize: '13px', fontStyle: 'italic' }}>
              No frames recorded yet. Click 'Start Recording' above to begin capturing session actions.
            </div>
          ) : (
            frames.map((f, i) => (
              <div
                key={i}
                style={{
                  background: '#0d1117',
                  border: '1px solid #30363d',
                  borderRadius: '6px',
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '12px',
                }}
              >
                <div>
                  <span style={{ fontWeight: 600, color: '#58a6ff', marginRight: '8px' }}>Frame #{i + 1}</span>
                  <span style={{ color: '#e6edf3' }}>{f.details}</span>
                </div>
                <span style={{ color: '#8b949e', fontFamily: 'monospace' }}>{f.timestamp}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ShowreelRecorder;
