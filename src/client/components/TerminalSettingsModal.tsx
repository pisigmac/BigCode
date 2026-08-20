import React from 'react';
import { authFetch } from '../utils/auth.ts';

export interface TerminalPreferences {
  fontSize: number;
  themeName: 'darkplus' | 'dracula' | 'monokai' | 'solarized';
  cursorStyle: 'block' | 'underline' | 'bar';
  cursorBlink: boolean;
  idleTimeout?: number;
}

interface TerminalSettingsModalProps {
  isOpen: boolean;
  preferences: TerminalPreferences;
  onUpdatePreferences: (newPrefs: Partial<TerminalPreferences>) => void;
  onClose: () => void;
}

export const TerminalSettingsModal: React.FC<TerminalSettingsModalProps> = ({
  isOpen,
  preferences,
  onUpdatePreferences,
  onClose,
}) => {
  if (!isOpen) return null;

  const [newRule, setNewRule] = React.useState('');
  const [customRules, setCustomRules] = React.useState<string[]>([]);

  React.useEffect(() => {
    authFetch('/api/interceptor/rules')
      .then((res) => res.json())
      .then((data) => {
        if (data.rules) setCustomRules(data.rules);
      })
      .catch(() => {});
  }, []);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.trim()) return;
    authFetch('/api/interceptor/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule: newRule }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.rules) setCustomRules(data.rules);
        setNewRule('');
      })
      .catch(() => {});
  };

  const handleRemoveRule = (rule: string) => {
    authFetch('/api/interceptor/rules', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.rules) setCustomRules(data.rules);
      })
      .catch(() => {});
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
        alignItems: 'center',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '520px',
          maxWidth: '90%',
          maxHeight: '90vh',
          overflowY: 'auto',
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>⚙️</span>
            <h3 style={{ margin: 0, fontSize: '18px', color: '#58a6ff' }}>Terminal Preferences & Guardrails</h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: '16px' }}
          >
            ✕
          </button>
        </div>

        {/* Font Size Setting */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600 }}>Terminal Font Size</label>
            <span style={{ fontSize: '13px', fontFamily: 'monospace', color: '#58a6ff' }}>{preferences.fontSize}px</span>
          </div>
          <input
            type="range"
            min="12"
            max="24"
            step="1"
            value={preferences.fontSize}
            onChange={(e) => onUpdatePreferences({ fontSize: parseInt(e.target.value, 10) })}
            style={{ width: '100%', cursor: 'pointer' }}
          />
        </div>

        {/* Color Theme Setting */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
            Color Theme
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {[
              { id: 'darkplus', name: 'Dark+ (Default)' },
              { id: 'dracula', name: 'Dracula' },
              { id: 'monokai', name: 'Monokai' },
              { id: 'solarized', name: 'Solarized Dark' },
            ].map((theme) => (
              <button
                key={theme.id}
                onClick={() => onUpdatePreferences({ themeName: theme.id as any })}
                style={{
                  background: preferences.themeName === theme.id ? 'rgba(56, 139, 253, 0.15)' : '#21262d',
                  border: `1px solid ${preferences.themeName === theme.id ? '#58a6ff' : '#30363d'}`,
                  color: preferences.themeName === theme.id ? '#58a6ff' : '#c9d1d9',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  textAlign: 'left',
                }}
              >
                {theme.name}
              </button>
            ))}
          </div>
        </div>

        {/* Cursor Style Setting */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
            Cursor Style
          </label>
          <div style={{ display: 'flex', gap: '10px' }}>
            {(['block', 'underline', 'bar'] as const).map((style) => (
              <button
                key={style}
                onClick={() => onUpdatePreferences({ cursorStyle: style })}
                style={{
                  flex: 1,
                  background: preferences.cursorStyle === style ? 'rgba(56, 139, 253, 0.15)' : '#21262d',
                  border: `1px solid ${preferences.cursorStyle === style ? '#58a6ff' : '#30363d'}`,
                  color: preferences.cursorStyle === style ? '#58a6ff' : '#c9d1d9',
                  padding: '8px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  textTransform: 'capitalize',
                }}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        {/* Idle Timeout Setting */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600 }}>Idle Agent Timeout</label>
            <span style={{ fontSize: '13px', fontFamily: 'monospace', color: '#58a6ff' }}>{preferences.idleTimeout || 1000}s</span>
          </div>
          <input
            type="range"
            min="60"
            max="3600"
            step="10"
            value={preferences.idleTimeout || 1000}
            onChange={(e) => onUpdatePreferences({ idleTimeout: parseInt(e.target.value, 10) })}
            style={{ width: '100%', cursor: 'pointer' }}
          />
        </div>

        {/* ENH-06: Custom Safety Interceptor Rules */}
        <div style={{ marginBottom: '20px', borderTop: '1px solid #30363d', paddingTop: '16px' }}>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
            🛡️ Custom Safety Interceptor Rules
          </label>
          <span style={{ fontSize: '11px', color: '#8b949e', display: 'block', marginBottom: '8px' }}>
            Add custom regex patterns to intercept before shell execution (e.g., `npm publish`, `git push --force`)
          </span>

          <form onSubmit={handleAddRule} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
            <input
              type="text"
              placeholder="e.g. npm publish|git push --force"
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              style={{
                flex: 1,
                background: '#0d1117',
                border: '1px solid #30363d',
                color: '#e6edf3',
                padding: '6px 10px',
                borderRadius: '6px',
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={!newRule.trim()}
              style={{
                background: '#238636',
                border: 'none',
                color: '#ffffff',
                padding: '6px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              + Add Rule
            </button>
          </form>

          {customRules.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {customRules.map((rule) => (
                <span
                  key={rule}
                  style={{
                    background: 'rgba(210, 153, 34, 0.15)',
                    color: '#d29922',
                    border: '1px solid rgba(210, 153, 34, 0.3)',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {rule}
                  <button
                    type="button"
                    onClick={() => handleRemoveRule(rule)}
                    style={{ background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer' }}
                    title="Remove rule"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Cursor Blink Setting */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, cursor: 'pointer' }} htmlFor="cursorBlinkToggle">
            Enable Cursor Blinking
          </label>
          <input
            id="cursorBlinkToggle"
            type="checkbox"
            checked={preferences.cursorBlink}
            onChange={(e) => onUpdatePreferences({ cursorBlink: e.target.checked })}
            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
          />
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
          Save & Apply Preferences
        </button>
      </div>
    </div>
  );
};
