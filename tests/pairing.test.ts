import { describe, it, expect } from 'vitest';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';
import { PairingDesk } from '../src/server/pairing.js';

describe('QR pairing (no token in URL)', () => {
  it('issues a one-time code and rejects reuse', () => {
    const desk = new PairingDesk();
    const { code, expiresIn } = desk.issueCode();
    expect(code).toMatch(/^[0-9a-f]{10}$/);
    expect(expiresIn).toBeGreaterThan(60);
    const token = desk.consumeCode(code);
    expect(token).toBeTruthy();
    expect(desk.isSessionValid(token!)).toBe(true);
    expect(desk.consumeCode(code)).toBeNull();
  });

  it('GET /api/network-info does not return the machine token', async () => {
    const app = createApp(new PtyManager());
    const res = await app.request('/api/network-info', { headers: { 'X-ACT-Token': AUTH_TOKEN } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.token).toBeUndefined();
    expect(String(body.url)).not.toContain('token=');
    expect(String(body.url)).toContain('/pair?c=');
  });

  it('bootstraps a localhost session cookie without exposing the machine token', async () => {
    const app = createApp(new PtyManager());
    const res = await app.request('/api/session/bootstrap', { headers: { Host: 'localhost:8080' } });
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie') || '';
    expect(cookie).toContain('bigcode_pair=');
    const body = await res.json();
    expect(body.mode).toBe('cookie');

    const logs = await app.request('/api/logs', { headers: { Cookie: cookie.split(';')[0] } });
    expect(logs.status).toBe(200);
  });

  it('GET /pair consumes the code and sets a cookie', async () => {
    const app = createApp(new PtyManager());
    const info = await app.request('/api/network-info', { headers: { 'X-ACT-Token': AUTH_TOKEN } });
    const { url } = await info.json();
    const code = new URL(url).searchParams.get('c') || '';
    const pair = await app.request(`/pair?c=${code}`);
    expect(pair.status).toBe(302);
    const cookie = pair.headers.get('set-cookie') || '';
    expect(cookie).toContain('bigcode_pair=');
    expect(cookie.toLowerCase()).toContain('httponly');

    const again = await app.request(`/pair?c=${code}`);
    expect(again.status).toBe(400);

    const logs = await app.request('/api/logs', { headers: { Cookie: cookie.split(';')[0] } });
    expect(logs.status).toBe(200);
  });
});
