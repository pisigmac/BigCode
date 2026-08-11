import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager } from './ptyManager.js';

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

  const session = ptyManager.createSession(sessionId, agent, cwd);

  session.shell.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }));
    }
  });

  ws.on('message', (message: string) => {
    try {
      const parsed = JSON.parse(message);
      if (parsed.type === 'input') {
        session.shell.write(parsed.data);
      } else if (parsed.type === 'resize') {
        ptyManager.resize(sessionId, parsed.cols, parsed.rows);
      }
    } catch (e) {
      console.error('Invalid WS frame:', e);
    }
  });

  ws.on('close', () => {
    ptyManager.killSession(sessionId);
  });
});

