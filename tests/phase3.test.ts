import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { serve } from '@hono/node-server';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';

describe('Phase 3 Feature REST Endpoints Integration Tests', () => {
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

  it('should return network info with a pairing URL and no machine token', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/network-info?token=${AUTH_TOKEN}`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.url).toContain('/pair?c=');
    expect(data.url).not.toContain('token=');
    expect(data.token).toBeUndefined();
  });

  it('should return workspace git status and diff for relationship map', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/workspace/files?token=${AUTH_TOKEN}`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.workspace).toBeDefined();
    expect(typeof data.workspace.gitStatus).toBe('string');
  });

  it('should log arena winner events to timeline', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/timeline/log?token=${AUTH_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'ARENA_WINNER',
        details: 'Winner chosen: AGY Assistant for prompt test',
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.event.eventType).toBe('ARENA_WINNER');
  });
});
