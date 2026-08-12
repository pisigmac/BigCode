import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager, PtySession } from './ptyManager.js';

const app = new Hono();
const ptyManager = new PtyManager();

app.get('/health', (c) => c.json({ status: 'ok' }));

const server = serve({ fetch: app.fetch, port: 8080 }, (info) => {
  console.log(`ACT server running on http://localhost:${info.port}`);
});
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '', 'http://localhost');
  if (url.pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws: WebSocket, request) => {
  const url = new URL(request.url || '', 'http://localhost');
  const sessionId = url.searchParams.get('sessionId') || 'default';
  const agent = url.searchParams.get('agent') || 'bash';
  const cwd = url.searchParams.get('cwd') || process.cwd();

  let session: PtySession;
  try {
    session = ptyManager.createSession(sessionId, agent, cwd, (exitInfo) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'exit', exitCode: exitInfo.exitCode, signal: exitInfo.signal }));
        ws.close();
      }
    });
  } catch (err: any) {
    console.error('Failed to create PTY session:', err);
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'error', message: err?.message || 'Failed to create PTY session' }));
    }
    ws.close();
    return;
  }

  session.shell.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }));
    }
  });

  ws.on('message', (message: WebSocket.RawData) => {
    try {
      const messageStr = typeof message === 'string' ? message : message.toString();
      const parsed = JSON.parse(messageStr);
      if (parsed && typeof parsed === 'object') {
        if (parsed.type === 'input' && typeof parsed.data === 'string') {
          session.shell.write(parsed.data);
        } else if (parsed.type === 'resize') {
          if (
            typeof parsed.cols === 'number' &&
            parsed.cols > 0 &&
            typeof parsed.rows === 'number' &&
            parsed.rows > 0
          ) {
            ptyManager.resize(sessionId, parsed.cols, parsed.rows);
          }
        }
      }
    } catch (e) {
      console.error('Invalid WS frame:', e);
    }
  });

  ws.on('error', (err) => {
    console.error('WebSocket error:', err);
    if (ptyManager.getSession(sessionId) === session) {
      ptyManager.killSession(sessionId);
    }
  });

  ws.on('close', () => {
    if (ptyManager.getSession(sessionId) === session) {
      ptyManager.killSession(sessionId);
    }
  });
});

