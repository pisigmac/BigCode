import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { SearchAddon } from 'xterm-addon-search';
import { InterceptorModal } from './InterceptorModal.tsx';
import { BROADCAST_EVENT } from '../utils/bus.ts';
import { sendTaskNotification } from '../utils/notification.ts';
import { targetQuery, targetLabel, type SessionTarget } from '../../server/hostTarget.ts';

import { TerminalPreferences } from './TerminalSettingsModal.tsx';

export interface TerminalPaneProps {
  sessionId: string;
  agent: string;
  cwd?: string;
  title?: string;
  isMaximized?: boolean;
  preferences?: TerminalPreferences;
  onToggleMaximize?: () => void;
  onIntercept?: (command: string) => void;
  onClose?: () => void;
  onAgentChange?: (newAgent: string) => void;
  availableAgents?: Array<{ id: string; displayName: string; available?: boolean }>;
  target?: SessionTarget;
  onRenameTitle?: (newTitle: string) => void;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  sessionId,
  agent,
  cwd,
  title,
  isMaximized = false,
  preferences,
  onToggleMaximize,
  onIntercept,
  onClose,
  onAgentChange,
  availableAgents,
  target,
  onRenameTitle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const searchAddonRef = useRef<SearchAddon | null>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [interceptedCommand, setInterceptedCommand] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findResult, setFindResult] = useState<'found' | 'not-found' | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [fellBack, setFellBack] = useState(false);
  const [resolvedCommand, setResolvedCommand] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(title || sessionId);
  const [idleCountdown, setIdleCountdown] = useState<number | null>(null);
  const [secondsIdle, setSecondsIdle] = useState<number>(0);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const lastOutputRef = useRef<number>(0);
  const holdIdRef = useRef<string | null>(null);

  useEffect(() => {
    setEditedTitle(title || sessionId);
  }, [title, sessionId]);

  useEffect(() => {
    const limit = preferences?.idleTimeout || 1000;
    const remaining = Math.max(0, limit - secondsIdle);
    const isBusy = isFocused || (Date.now() - lastOutputRef.current < 2000);
    const statusText = isBusy ? 'Active' : `${remaining}s`;
    window.dispatchEvent(new CustomEvent('pane-idle-update', { detail: { sessionId, statusText } }));
  }, [sessionId, secondsIdle, isFocused, preferences?.idleTimeout]);

  // Map theme names to xterm color themes
  const getThemeColors = (themeName?: string) => {
    switch (themeName) {
      case 'dracula':
        return { background: '#282a36', foreground: '#f8f8f2', cursor: '#50fa7b', selectionBackground: '#44475a' };
      case 'monokai':
        return { background: '#272822', foreground: '#f8f8f2', cursor: '#f92672', selectionBackground: '#49483e' };
      case 'solarized':
        return { background: '#002b36', foreground: '#839496', cursor: '#2aa198', selectionBackground: '#073642' };
      default:
        return { background: '#0d1117', foreground: '#c9d1d9', cursor: '#58a6ff', selectionBackground: '#1f6feb44' };
    }
  };

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous elements if any
    containerRef.current.innerHTML = '';

    const themeColors = getThemeColors(preferences?.themeName);

    const term = new Terminal({
      cursorBlink: preferences?.cursorBlink !== undefined ? preferences.cursorBlink : true,
      cursorStyle: preferences?.cursorStyle || 'block',
      fontSize: preferences?.fontSize || 14,
      fontFamily: 'Consolas, "Liberation Mono", Menlo, Courier, monospace',
      wordSeparator: ' ()[]{}\'"', // Customize separators to allow easy path/URL selection
      theme: {
        background: themeColors.background,
        foreground: themeColors.foreground,
        cursor: themeColors.cursor,
        selectionBackground: themeColors.selectionBackground,
        black: '#484f58',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39c5cf',
        white: '#b1bac4',
      },
    });

    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(searchAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    // Middle-click paste handler
    const canvas = containerRef.current;
    const handleAuxClick = (e: MouseEvent) => {
      if (e.button === 1) { // Middle click
        e.preventDefault();
        navigator.clipboard.readText()
          .then((text) => {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'input', data: text }));
            }
          })
          .catch(() => {});
      }
    };
    if (canvas) {
      canvas.addEventListener('auxclick', handleAuxClick);
    }

    // Copy-on-select capability: automatically copy highlighted text to clipboard
    term.onSelectionChange(() => {
      if (term.hasSelection()) {
        const selection = term.getSelection();
        if (selection) {
          navigator.clipboard.writeText(selection).catch(() => {});
        }
      }
    });

    // Notify when pane gets focus using DOM focus event on terminal textarea
    const textarea = term.textarea;
    const handleFocus = () => {
      lastActivityRef.current = Date.now();
      setSecondsIdle(0);
      setIsFocused(true);
      window.dispatchEvent(new CustomEvent('pane-focus', { detail: { sessionId } }));
    };
    const handleBlur = () => {
      setIsFocused(false);
    };
    if (textarea) {
      textarea.addEventListener('focus', handleFocus);
      textarea.addEventListener('blur', handleBlur);
    }

    // Direct input execution listener for Command History execution
    const handleHistoryInput = (e: Event) => {
      const text = (e as CustomEvent<{ text: string }>).detail?.text;
      if (text && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data: `${text}\r` }));
      }
    };
    window.addEventListener(`pane-input-${sessionId}`, handleHistoryInput);

    termRef.current = term;
    fitAddonRef.current = fitAddon;
    searchAddonRef.current = searchAddon;

    let isMounted = true;
    let reconnectTimeout: any = null;

      let disableReconnect = false;

      const connectWs = () => {
        if (!isMounted) return;
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProtocol}//${window.location.host}/ws?sessionId=${encodeURIComponent(
          sessionId
        )}&session=${encodeURIComponent(sessionId)}&agent=${encodeURIComponent(agent)}${targetQuery(target)}`;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          disableReconnect = false;
          setStatus('connected');
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
          setTimeout(() => {
            if (isMounted) term.focus();
          }, 50);
        };

        ws.onclose = () => {
          if (!isMounted) return;
          setStatus('disconnected');
          if (disableReconnect) {
            term.write(`\r\n\x1b[31m[System Error] Terminal execution failed. Reconnection disabled to prevent loops.\x1b[0m\r\n`);
          } else {
            term.write(`\r\n\x1b[33m[System] Connection lost. Reconnecting in 3s...\x1b[0m\r\n`);
            reconnectTimeout = setTimeout(connectWs, 3000);
          }
        };

        ws.onerror = () => {
          if (!isMounted) return;
          setStatus('disconnected');
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          lastActivityRef.current = Date.now();
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'intercept') {
              holdIdRef.current = msg.holdId || null;
              setInterceptedCommand(msg.command);
              if (onIntercept) {
                onIntercept(msg.command);
              }
            } else if (msg.type === 'session_info') {
              setFellBack(Boolean(msg.fellBack));
              setResolvedCommand(msg.resolvedCommand || '');
            } else if (msg.type === 'output') {
              lastOutputRef.current = Date.now();
              term.write(msg.data);
            } else if (msg.type === 'error') {
              disableReconnect = true;
              term.write(`\r\n\x1b[31m[System Error] ${msg.message}\x1b[0m\r\n`);
            } else if (msg.type === 'exit') {
              disableReconnect = true;
              term.write(`\r\n\x1b[33m[System] Process exited with code ${msg.exitCode}. Falling back to bash...\x1b[0m\r\n`);
              if (agent !== 'bash' && onAgentChange) {
                setTimeout(() => {
                  onAgentChange('bash');
                }, 1000);
              }
            }
          } catch (e) {
            term.write(event.data);
          }
        };
      };

      connectWs();

    term.onData((data) => {
      lastActivityRef.current = Date.now();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const handleResize = () => {
      fitAddon.fit();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
      }
    };

    const onBroadcast = (ev: Event) => {
      const text = (ev as CustomEvent<{ text?: string }>).detail?.text;
      if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(JSON.stringify({ type: 'input', data: `${text}\r` }));
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen((v) => !v);
      }
    };

    const idleInterval = setInterval(() => {
      if (agent === 'bash') {
        setIdleCountdown(null);
        setSecondsIdle(0);
        return;
      }

      const limit = preferences?.idleTimeout || 1000;
      const idleTime = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      setSecondsIdle(idleTime);

      if (idleTime >= limit) {
        term.write(`\r\n\x1b[31m[System] Session has been idle for ${idleTime}s. Auto-exiting to bash...\x1b[0m\r\n`);
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.close();
        }
        if (onAgentChange) {
          onAgentChange('bash');
        }
        setIdleCountdown(null);
      } else if (idleTime >= limit - 5) {
        setIdleCountdown(limit - idleTime);
      } else {
        setIdleCountdown(null);
      }
    }, 1000);

    window.addEventListener('resize', handleResize);
    window.addEventListener(BROADCAST_EVENT, onBroadcast);
    window.addEventListener('keydown', onKey);

    return () => {
      isMounted = false;
      clearInterval(idleInterval);
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener(BROADCAST_EVENT, onBroadcast);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(`pane-input-${sessionId}`, handleHistoryInput);
      if (canvas) {
        canvas.removeEventListener('auxclick', handleAuxClick);
      }
      if (textarea) {
        textarea.removeEventListener('focus', handleFocus);
        textarea.removeEventListener('blur', handleBlur);
      }
      if (wsRef.current) wsRef.current.close();
      term.dispose();
    };
  }, [sessionId, agent, target?.kind, target?.host, target?.container, target?.pod]);

  useEffect(() => {
    const term = termRef.current;
    if (!term || !preferences) return;
    const colors = getThemeColors(preferences.themeName);
    term.options.fontSize = preferences.fontSize;
    term.options.cursorBlink = preferences.cursorBlink;
    term.options.cursorStyle = preferences.cursorStyle;
    term.options.theme = { ...term.options.theme, ...colors };
    fitAddonRef.current?.fit();
  }, [preferences]);

  // Re-fit xterm viewport whenever isMaximized state toggles
  useEffect(() => {
    if (fitAddonRef.current && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      setTimeout(() => {
        fitAddonRef.current?.fit();
        if (termRef.current) {
          wsRef.current?.send(
            JSON.stringify({ type: 'resize', cols: termRef.current.cols, rows: termRef.current.rows })
          );
        }
      }, 50);
    }
  }, [isMaximized]);

  const handleAuthorize = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'authorize', holdId: holdIdRef.current }));
    }
    holdIdRef.current = null;
    setInterceptedCommand(null);
  };

  const handleDeny = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'deny', holdId: holdIdRef.current }));
    }
    holdIdRef.current = null;
    setInterceptedCommand(null);
  };

  const handleCopyScrollback = () => {
    if (!termRef.current) return;
    termRef.current.selectAll();
    const selection = termRef.current.getSelection();
    if (selection) {
      navigator.clipboard.writeText(selection);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 2000);
    }
    termRef.current.clearSelection();
  };

  const handleDownloadLog = () => {
    if (!termRef.current) return;
    termRef.current.selectAll();
    const selection = termRef.current.getSelection() || '';
    termRef.current.clearSelection();

    const blob = new Blob([selection], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bigcode-${sessionId}-${Date.now()}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearScreen = () => {
    termRef.current?.clear();
  };

  const handleFind = (next = true) => {
    if (!searchAddonRef.current || !findQuery) {
      setFindResult(null);
      return;
    }
    const found = next
      ? searchAddonRef.current.findNext(findQuery)
      : searchAddonRef.current.findPrevious(findQuery);
    setFindResult(found ? 'found' : 'not-found');
  };

  const handlePaste = async () => {
    setMenu(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data: text }));
      }
    } catch {
      // clipboard permission denied
    }
  };

  return (
    <div className={`terminal-pane ${isMaximized ? 'maximized' : ''}`}>
      <div className="terminal-header">
        <div className="terminal-header-title">
          {onAgentChange ? (
            <select
              className="badge-agent agent-select"
              value={agent}
              onChange={(e) => {
                onAgentChange(e.target.value);
                e.target.blur();
              }}
            >
              {(availableAgents && availableAgents.length
                ? availableAgents
                : [
                    { id: 'bash', displayName: 'bash', available: true },
                    { id: 'claude', displayName: 'claude' },
                    { id: 'codex', displayName: 'codex' },
                    { id: 'gemini', displayName: 'gemini' },
                    { id: 'grok', displayName: 'grok' },
                    { id: 'kimi', displayName: 'kimi' },
                    { id: 'antigravity', displayName: 'antigravity' },
                  ]
              ).map((a) => (
                <option key={a.id} value={a.id} disabled={a.available === false}>
                  {a.id.toUpperCase()}
                  {a.available === false ? ' (not installed)' : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="badge-agent">{agent.toUpperCase()}</span>
          )}
          <span className="badge-session">{sessionId}</span>
          {isEditingTitle ? (
            <input
              type="text"
              className="session-title-input"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              onBlur={() => {
                setIsEditingTitle(false);
                if (onRenameTitle) onRenameTitle(editedTitle);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setIsEditingTitle(false);
                  if (onRenameTitle) onRenameTitle(editedTitle);
                } else if (e.key === 'Escape') {
                  setIsEditingTitle(false);
                  setEditedTitle(title || sessionId);
                }
              }}
              autoFocus
              style={{
                background: 'var(--bg-card)',
                color: 'var(--text-color)',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                padding: '2px 6px',
                fontSize: '11px',
                marginLeft: '8px',
                outline: 'none',
              }}
            />
          ) : (
            <span
              className="session-title-label"
              onDoubleClick={() => {
                setEditedTitle(title || sessionId);
                setIsEditingTitle(true);
              }}
              title="Double click to rename session"
              style={{
                marginLeft: '8px',
                cursor: 'pointer',
                color: 'var(--text-color)',
                fontWeight: 'bold',
                textDecoration: 'underline dotted var(--border-color)',
              }}
            >
              {title || sessionId}
            </span>
          )}
          {target && target.kind !== 'local' && (
            <span className="fallback-badge" title={targetLabel(target)}>
              {targetLabel(target)}
            </span>
          )}
          {fellBack && (
            <span className="fallback-badge" title={`Wanted ${agent}, started ${resolvedCommand || 'bash'}`}>
              {resolvedCommand || 'bash'} (not {agent})
            </span>
          )}
          {copyToast && <span className="copy-toast">Copied</span>}
        </div>

        <div className="terminal-header-controls">
          <div className="conn-status">
            <span className={`status-dot ${status}`}></span>
            <span>{status}</span>
          </div>
          <button className="pane-icon-btn" onClick={handleCopyScrollback} title="Copy scrollback">Copy</button>
          <button className="pane-icon-btn" onClick={handleDownloadLog} title="Download log">Log</button>
          <button className="pane-icon-btn" onClick={handleClearScreen} title="Clear screen">Clear</button>
          <button className="pane-icon-btn" onClick={() => setFindOpen((v) => !v)} title="Find in output (Ctrl+F)">Find</button>
          {onToggleMaximize && (
            <button className={`pane-icon-btn ${isMaximized ? 'active' : ''}`} onClick={onToggleMaximize} title={isMaximized ? 'Restore split' : 'Maximize'}>
              {isMaximized ? 'Restore' : 'Max'}
            </button>
          )}
          {onClose && (
            <button className="pane-icon-btn danger" onClick={onClose} title="Close pane">✕</button>
          )}
        </div>
      </div>

      {findOpen && (
        <div className="pane-find-bar" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            autoFocus
            value={findQuery}
            placeholder="Find in output…"
            onChange={(e) => {
              setFindQuery(e.target.value);
              setFindResult(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleFind(!e.shiftKey);
              if (e.key === 'Escape') setFindOpen(false);
            }}
            style={{
              border: findResult === 'not-found' ? '1px solid #ff7b72' : findResult === 'found' ? '1px solid #3fb950' : '1px solid var(--border-color)',
              outline: 'none',
              padding: '4px 8px',
              borderRadius: '4px',
              background: '#0d1117',
              color: '#e6edf3',
            }}
          />
          {findResult === 'not-found' && <span style={{ color: '#ff7b72', fontSize: '11px', fontWeight: 600, paddingRight: '4px' }}>No match</span>}
          {findResult === 'found' && <span style={{ color: '#3fb950', fontSize: '11px', fontWeight: 600, paddingRight: '4px' }}>Match found</span>}
          <button className="pane-icon-btn" onClick={() => handleFind(false)}>Prev</button>
          <button className="pane-icon-btn" onClick={() => handleFind(true)}>Next</button>
          <button className="pane-icon-btn" onClick={() => { setFindOpen(false); setFindResult(null); }}>✕</button>
        </div>
      )}

      <div
        className="terminal-canvas-container"
        ref={containerRef}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu({ x: e.clientX, y: e.clientY });
        }}
        onClick={() => setMenu(null)}
      />

      {status === 'connecting' && (
        <div className="terminal-overlay-banner reconnecting">
          <span className="spinner">🔄</span>
          <span>Connection lost. Reconnecting...</span>
        </div>
      )}

      {menu && (
        <div className="pane-context-menu" style={{ top: menu.y, left: menu.x }}>
          <button onClick={handlePaste}>Paste</button>
          <button onClick={() => { handleCopyScrollback(); setMenu(null); }}>Copy scrollback</button>
          <button onClick={() => { setFindOpen(true); setMenu(null); }}>Find…</button>
        </div>
      )}

      {idleCountdown !== null && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: '#161b22',
          border: '2px solid #f85149',
          borderRadius: '8px',
          padding: '16px 24px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          zIndex: 100,
          textAlign: 'center',
          color: '#c9d1d9',
          fontFamily: 'sans-serif'
        }}>
          <h4 style={{ margin: '0 0 8px 0', color: '#ff7b72' }}>Idle Session Warning ⚠️</h4>
          <p style={{ margin: '0 0 12px 0', fontSize: '13px' }}>Agent is idle. Closing session in <strong>{idleCountdown}</strong> seconds...</p>
          <button
            onClick={() => {
              lastActivityRef.current = Date.now();
              setIdleCountdown(null);
            }}
            style={{
              background: '#238636',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              padding: '6px 12px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 'bold'
            }}
          >
            Keep Active
          </button>
        </div>
      )}

      {interceptedCommand && (
        <InterceptorModal
          command={interceptedCommand}
          isOpen={!!interceptedCommand}
          onAuthorize={handleAuthorize}
          onDeny={handleDeny}
        />
      )}
    </div>
  );
};
