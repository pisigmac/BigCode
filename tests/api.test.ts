import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { serve } from '@hono/node-server';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';

describe('Comprehensive REST API Endpoints Integration Tests', () => {
  let server: ReturnType<typeof serve>;
  let ptyManager: PtyManager;
  let port: number;

  beforeEach(async () => {
    ptyManager = new PtyManager();
    const app = createApp(ptyManager);

    await new Promise<void>((resolve) => {
      server = serve({ fetch: app.fetch, port: 0 }, (info) => {
        port = info.port;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('should support full CRUD lifecycle for context pins (/api/pins)', async () => {
    // 1. Create Pin
    const createRes = await fetch(`http://127.0.0.1:${port}/api/pins?token=${AUTH_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'test-pin-100',
        title: 'Test Pin Title',
        type: 'snippet',
        content: 'const x = 42;',
      }),
    });
    expect(createRes.status).toBe(200);
    const createData = await createRes.json();
    expect(createData.success).toBe(true);
    expect(createData.pin.title).toBe('Test Pin Title');

    // 2. Get Pins
    const getRes = await fetch(`http://127.0.0.1:${port}/api/pins?token=${AUTH_TOKEN}`);
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.success).toBe(true);
    expect(getData.pins.some((p: any) => p.id === 'test-pin-100')).toBe(true);

    // 3. Delete Pin
    const deleteRes = await fetch(`http://127.0.0.1:${port}/api/pins/test-pin-100?token=${AUTH_TOKEN}`, {
      method: 'DELETE',
    });
    expect(deleteRes.status).toBe(200);
    const deleteData = await deleteRes.json();
    expect(deleteData.success).toBe(true);
  });

  it('should return timeline events list from GET /api/timeline', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/timeline?token=${AUTH_TOKEN}`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.events)).toBe(true);
  });

  it('should handle session handoff request via POST /api/handoff', async () => {
    const session1 = ptyManager.createSession('pane-1', 'antigravity', process.cwd());
    const session2 = ptyManager.createSession('pane-2', 'claude', process.cwd());

    const res = await fetch(`http://127.0.0.1:${port}/api/handoff?token=${AUTH_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceId: 'pane-1',
        targetId: 'pane-2',
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);

    ptyManager.killSession('pane-1');
    ptyManager.killSession('pane-2');
  });

  it('should return 400 bad request when handoff targetId is missing', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/handoff?token=${AUTH_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.success).toBe(false);
  });
});
