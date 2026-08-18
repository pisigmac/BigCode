import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { serve } from '@hono/node-server';
import fs from 'fs';
import path from 'path';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';

import { getBigCodeFilePath } from '../src/server/paths.js';

describe('Authentication & Security Token Integration Tests', () => {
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

  it('should generate .act-token file on server startup', () => {
    const tokenPath = getBigCodeFilePath('.act-token');
    const tokenCwdPath = path.join(process.cwd(), '.act-token');
    const tokenExists = fs.existsSync(tokenPath) || fs.existsSync(tokenCwdPath);
    expect(tokenExists).toBe(true);
    const activePath = fs.existsSync(tokenPath) ? tokenPath : tokenCwdPath;
    const tokenContent = fs.readFileSync(activePath, 'utf-8').trim();
    expect(tokenContent.length).toBeGreaterThan(0);
  });

  it('should reject unauthenticated REST request to /api/pins with 401 Unauthorized', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/pins`);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.error).toContain('Unauthorized');
  });

  it('should reject request with invalid token header with 401 Unauthorized', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/pins`, {
      headers: { 'X-ACT-Token': 'invalid-token-12345' },
    });
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.success).toBe(false);
  });

  it('should accept request with valid X-ACT-Token header', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/pins`, {
      headers: { 'X-ACT-Token': AUTH_TOKEN },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
  });

  it('should accept request with valid ?token= query parameter', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/pins?token=${AUTH_TOKEN}`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
  });
});
