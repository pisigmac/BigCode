import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager, PtySession } from './ptyManager.js';
import { Database } from './database.js';

export function formatHandoffPayload(cwd?: string, gitDiff?: string, lastError?: string): string {
  const safeCwd = typeof cwd === 'string' ? cwd : '';
  const safeGitDiff = typeof gitDiff === 'string' ? gitDiff : '';
  const safeLastError = typeof lastError === 'string' ? lastError : '';
  return `\n[Handoff Context]:\nActive CWD: ${safeCwd}\nUncommitted changes: ${safeGitDiff}\nErrors captured: ${safeLastError}\n\n`;
}

export function createApp(ptyManager: PtyManager, db?: Database) {
  const app = new Hono();
  const database = db || new Database();

  app.get('/health', (c) => c.json({ status: 'ok' }));

  app.post('/api/handoff', async (c) => {
    try {
      const body = await c.req.json();
      const { targetId, cwd, gitDiff, lastError } = body && typeof body === 'object' ? body : {};

      if (!targetId || typeof targetId !== 'string') {
        return c.json({ success: false, error: 'targetId is required' }, 400);
      }

      const session = ptyManager.getSession(targetId);
      if (session) {
        const payload = formatHandoffPayload(cwd, gitDiff, lastError);
        session.shell.write(payload);
        return c.json({ success: true, message: `Context injected into session ${targetId}` });
      }
      return c.json({ success: false, error: 'Session not found' }, 404);
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Invalid request' }, 400);
    }
  });

  app.get('/api/timeline', async (c) => {
    try {
      const events = await database.getEvents();
      return c.json({ success: true, events });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Failed to fetch timeline events' }, 500);
    }
  });

  app.post('/api/timeline/log', async (c) => {
    try {
      const body = await c.req.json();
      const eventType = body?.eventType || body?.event_type || body?.type;
      const details = body?.details;

      if (!eventType || typeof eventType !== 'string') {
        return c.json({ success: false, error: 'eventType is required' }, 400);
      }

      const detailsStr = typeof details === 'string' ? details : JSON.stringify(details ?? '');
      const event = await database.logEvent(eventType, detailsStr);
      return c.json({ success: true, event });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Invalid request' }, 400);
    }
  });

  return app;
}

const ptyManager = new PtyManager();
export const database = new Database('./act.db');
export const app = createApp(ptyManager, database);

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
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
}
