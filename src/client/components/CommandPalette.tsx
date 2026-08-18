import React, { useState, useEffect, useRef } from 'react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onBroadcast: (command: string) => void;
  onAddPane: (agent: string) => void;
  onOpenArena: () => void;
  onOpenMap: () => void;
  onOpenShowreel: () => void;
  onOpenSettings: () => void;
  onOpenLogs?: () => void;
  onOpenDiff?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onBroadcast,
  onAddPane,
  onOpenArena,
  onOpenMap,
  onOpenShowreel,
  onOpenSettings,
  onOpenLogs,
  onOpenDiff,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!query.trim()) return;

      if (e.shiftKey) {
        // Shift+Enter: Broadcast to all open terminal split panes
        onBroadcast(query);
        onClose();
      } else {
        // Enter: Check matching command or broadcast
        const q = query.toLowerCase().trim();
        if (q === 'arena') {
          onOpenArena();
        } else if (q === 'map') {
          onOpenMap();
        } else if (q === 'showreel') {
          onOpenShowreel();
        } else if (q === 'settings') {
          onOpenSettings();
        } else if (q === 'logs' && onOpenLogs) {
          onOpenLogs();
        } else if ((q === 'diff' || q === 'git') && onOpenDiff) {
          onOpenDiff();
        } else {
          onBroadcast(query);
        }
        onClose();
      }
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
        background: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        paddingTop: '80px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '600px',
          maxWidth: '90%',
          height: 'fit-content',
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: '12px',
          boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div style={{ padding: '16px', borderBottom: '1px solid #30363d', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '18px', color: '#58a6ff' }}>🔍</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or prompt... (Press Enter to execute, Shift+Enter to Broadcast to All)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: '#e6edf3',
              fontSize: '15px',
              fontFamily: 'system-ui, sans-serif',
              outline: 'none',
            }}
          />
          <span style={{ fontSize: '11px', background: '#21262d', color: '#8b949e', border: '1px solid #30363d', borderRadius: '4px', padding: '2px 6px' }}>
            ESC
          </span>
        </div>

        {/* Quick Actions List */}
        <div style={{ padding: '8px', maxHeight: '320px', overflowY: 'auto' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#8b949e', padding: '8px 12px 4px 12px' }}>
            QUICK ACTIONS (Press Enter)
          </div>

          <div
            onClick={() => { onAddPane('antigravity'); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>⚡ + Split Antigravity AI Terminal</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>Action</span>
          </div>

          <div
            onClick={() => { onAddPane('claude'); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>🟣 + Split Claude Code Terminal</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>Action</span>
          </div>

          <div
            onClick={() => { onOpenArena(); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>⚔️ Open Agent Arena (A/B Benchmark)</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>Tool</span>
          </div>

          <div
            onClick={() => { onOpenMap(); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>🗺️ Open Workspace Relationship Map</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>Tool</span>
          </div>

          <div
            onClick={() => { onOpenShowreel(); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>🎬 Open "Showreel" Action Recorder</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>Tool</span>
          </div>

          <div
            onClick={() => { onOpenSettings(); onClose(); }}
            style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
            className="palette-item"
          >
            <span>Preferences</span>
            <span style={{ fontSize: '12px', color: '#8b949e' }}>settings</span>
          </div>
          {onOpenLogs && (
            <div
              onClick={() => { onOpenLogs(); onClose(); }}
              style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
              className="palette-item"
            >
              <span>Audit logs</span>
              <span style={{ fontSize: '12px', color: '#8b949e' }}>logs</span>
            </div>
          )}
          {onOpenDiff && (
            <div
              onClick={() => { onOpenDiff(); onClose(); }}
              style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: '#c9d1d9' }}
              className="palette-item"
            >
              <span>Git diff</span>
              <span style={{ fontSize: '12px', color: '#8b949e' }}>diff</span>
            </div>
          )}
        </div>

        {/* Footer Hint */}
        <div style={{ padding: '8px 16px', background: '#0d1117', borderTop: '1px solid #30363d', fontSize: '11px', color: '#8b949e', display: 'flex', justifyContent: 'space-between' }}>
          <span>Press <strong>Shift+Enter</strong> to broadcast prompt to all active splits</span>
          <span>Cmd+K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
