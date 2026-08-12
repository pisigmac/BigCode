import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';

export interface TerminalPaneProps {
  sessionId: string;
  agent: string;
  cwd?: string;
  title?: string;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  sessionId,
  agent,
  cwd,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous elements if any
    containerRef.current.innerHTML = '';

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: 'Consolas, "Liberation Mono", Menlo, Courier, monospace',
      theme: {
        background: '#0d1117',
        foreground: '#c9d1d9',
        cursor: '#58a6ff',
        selectionBackground: '#1f6feb44',
        black: '#484f58',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39c5cf',
        white: '#b1bac4',
        brightBlack: '#6e7681',
        brightRed: '#ffa198',
        brightGreen: '#56d364',
        brightYellow: '#e3b341',
        brightBlue: '#79c0ff',
        brightMagenta: '#d2a8ff',
        brightCyan: '#56d4dd',
        brightWhite: '#f0f6fc',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);

    setTimeout(() => {
      try {
        fitAddon.fit();
      } catch (e) {
        // Container might not be sized yet
      }
    }, 50);

    const host = window.location.hostname || 'localhost';
    let wsUrl = `ws://${host}:8080/ws?sessionId=${encodeURIComponent(sessionId)}&agent=${encodeURIComponent(agent)}`;
    if (cwd) {
      wsUrl += `&cwd=${encodeURIComponent(cwd)}`;
    }

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setStatus('connected');
      if (term.cols && term.rows) {
        ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'output' && typeof msg.data === 'string') {
          term.write(msg.data);
        } else if (msg.type === 'exit') {
          term.write(`\r\n\x1b[33m[Process exited with code ${msg.exitCode}]\x1b[0m\r\n`);
          setStatus('disconnected');
        } else if (msg.type === 'error') {
          term.write(`\r\n\x1b[31m[Error: ${msg.message}]\x1b[0m\r\n`);
        }
      } catch (e) {
        console.error('Failed to parse WS message:', e);
      }
    };

    ws.onerror = () => {
      setStatus('disconnected');
    };

    ws.onclose = () => {
      setStatus('disconnected');
    };

    const dataDisposable = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const handleResize = () => {
      try {
        fitAddon.fit();
        if (ws.readyState === WebSocket.OPEN && term.cols && term.rows) {
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
        }
      } catch (e) {
        // ignore fit error when hidden or detached
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      dataDisposable.dispose();
      ws.close();
      term.dispose();
    };
  }, [sessionId, agent, cwd]);

  return (
    <div className="terminal-pane">
      <div className="terminal-header">
        <div className="terminal-header-title">
          <span className="badge-agent">{agent.toUpperCase()}</span>
          <span className="badge-session">{sessionId}</span>
          {title && <span style={{ color: 'var(--text-muted)' }}>- {title}</span>}
        </div>
        <div className="terminal-header-controls">
          <div className="conn-status">
            <span className={`status-dot ${status}`}></span>
            <span>{status}</span>
          </div>
        </div>
      </div>
      <div className="terminal-canvas-container" ref={containerRef} />
    </div>
  );
};
