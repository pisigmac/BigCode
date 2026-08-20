import React, { useEffect, useState, useRef } from 'react';
import { authFetch } from '../utils/auth.ts';

interface LogRow {
  id: number;
  timestamp: string;
  kind: string;
  agent: string | null;
  command: string | null;
}

interface HistoryPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCommand: (command: string) => void;
}

export const HistoryPalette: React.FC<HistoryPaletteProps> = ({ isOpen, onClose, onSelectCommand }) => {
  const [history, setHistory] = useState<string[]>([]);
  const [commandsMeta, setCommandsMeta] = useState<Record<string, { agent: string; time: string }>>({});
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const loadHistory = async () => {
      try {
        const res = await authFetch('/api/logs?kind=COMMAND_EXEC');
        const data = await res.json();
        if (data.success && Array.isArray(data.logs)) {
          const uniqueCmds: string[] = [];
          const meta: Record<string, { agent: string; time: string }> = {};

          data.logs.forEach((log: LogRow) => {
            const cmd = (log.command || '').trim();
            if (cmd && !uniqueCmds.includes(cmd)) {
              uniqueCmds.push(cmd);
              meta[cmd] = {
                agent: log.agent || 'bash',
                time: new Date(log.timestamp).toLocaleTimeString(),
              };
            }
          });

          setHistory(uniqueCmds);
          setCommandsMeta(meta);
          setSelectedIndex(0);
        }
      } catch (err) {
        console.error('Failed to load command history:', err);
      }
    };

    loadHistory();
    // Focus search box automatically
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = history.filter((cmd) => cmd.toLowerCase().includes(query.toLowerCase()));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = filtered[selectedIndex];
      if (cmd) {
        onSelectCommand(cmd);
        onClose();
      }
    }
  };

  const getAgentColor = (agent: string): string => {
    switch (agent.toLowerCase()) {
      case 'bash': return '#2ea44f';
      case 'claude': return '#d29922';
      case 'antigravity': return '#2188ff';
      case 'kimi': return '#8957e5';
      default: return '#db6d28';
    }
  };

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
        paddingTop: '100px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '600px',
          maxHeight: '420px',
          background: '#0d1117',
          border: '1px solid #30363d',
          borderRadius: '8px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          color: '#c9d1d9',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div style={{ padding: '14px', borderBottom: '1px solid #30363d', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '16px' }}>📜</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search command history... (Up/Down to select, Enter to run)"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#e6edf3',
              fontSize: '14px',
            }}
          />
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: '12px' }}
          >
            ✕
          </button>
        </div>

        {/* History List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
          {filtered.length === 0 ? (
            <div style={{ color: '#8b949e', padding: '16px', fontSize: '13px', fontStyle: 'italic' }}>
              No matching commands found in audit logs.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              const meta = commandsMeta[cmd] || { agent: 'bash', time: '' };
              return (
                <div
                  key={idx}
                  onClick={() => {
                    onSelectCommand(cmd);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    padding: '10px 14px',
                    background: isSelected ? '#1f6feb22' : 'transparent',
                    borderLeft: isSelected ? '3px solid #58a6ff' : '3px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '13px',
                  }}
                >
                  <span style={{ fontFamily: 'monospace', color: isSelected ? '#58a6ff' : '#e6edf3', wordBreak: 'break-all' }}>
                    {cmd}
                  </span>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px' }}>
                    <span
                      style={{
                        backgroundColor: getAgentColor(meta.agent),
                        color: '#ffffff',
                        padding: '1px 6px',
                        borderRadius: '10px',
                        fontSize: '9px',
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                      }}
                    >
                      {meta.agent}
                    </span>
                    <span style={{ color: '#8b949e', fontSize: '11px', fontFamily: 'monospace' }}>{meta.time}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default HistoryPalette;
