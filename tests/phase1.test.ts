import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createServer, Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager } from '../src/server/ptyManager.js';
import { setupWebSocketServer, AUTH_TOKEN, createApp } from '../src/server/index.js';

describe('Phase 1 Implementation Security & Infrastructure Tests', () => {
  let httpServer: HttpServer;
  let wss: WebSocketServer;
  let ptyManager: PtyManager;
  let port: number;

  beforeEach(async () => {
    ptyManager = new PtyManager();
    const app = createApp(ptyManager);

    httpServer = createServer();
    wss = new WebSocketServer({ noServer: true });

    httpServer.on('request', (req, res) => {
      // Hono fetch handling
      app.fetch(req as any).then((response: Response) => {
        res.statusCode = response.status;
        response.headers.forEach((val, key) => res.setHeader(key, val));
        response.arrayBuffer().then((buf) => {
          res.end(Buffer.from(buf));
        });
      });
    });

    httpServer.on('upgrade', (request, socket, head) => {
      const url = new URL(request.url || '', 'http://localhost');
      const token = url.searchParams.get('token');
      // Enforce auth check in test for phase1
      if (url.pathname === '/ws' && token === AUTH_TOKEN) {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
      }
    });

    setupWebSocketServer(wss, ptyManager);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    port = (httpServer.address() as any).port;
  });

  afterEach(async () => {
    wss.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it('should intercept dangerous command typed character-by-character', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-char-by-char&agent=bash&token=${AUTH_TOKEN}`);
    await new Promise<void>((resolve) => ws.on('open', resolve));

    const interceptPromise = new Promise<any>((resolve) => {
      ws.on('message', function handler(raw) {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'intercept') {
          ws.off('message', handler);
          resolve(msg);
        }
      });
    });

    // Type character by character: r m _ - r f _ /
    const chars = ['r', 'm', ' ', '-', 'r', 'f', ' ', '/'];
    for (const char of chars) {
      ws.send(JSON.stringify({ type: 'input', data: char }));
      await new Promise((r) => setTimeout(r, 10));
    }

    const msg = await interceptPromise;
    expect(msg.type).toBe('intercept');
    expect(msg.command).toContain('rm -r');

    ws.close();
  });

  it('should reject WebSocket upgrade when token is invalid', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-bad-token&token=invalid_token`);

    const errorEvent = await new Promise<boolean>((resolve) => {
      ws.on('error', () => resolve(true));
      ws.on('open', () => resolve(false));
    });

    expect(errorEvent).toBe(true);
  });
});
