import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Database } from '../src/server/database.js';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';
import { SsoService } from '../src/server/sso.js';

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('GitHub SSO', () => {
  let db: Database;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    db = new Database(':memory:');
    await db.init();
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('login/device/code')) {
        return jsonResponse({
          device_code: 'dev-1',
          user_code: 'ABCD-1234',
          verification_uri: 'https://github.com/login/device',
          interval: 5,
          expires_in: 900,
        });
      }
      if (url.includes('login/oauth/access_token')) {
        return jsonResponse({ access_token: 'gho_test_token' });
      }
      if (url.endsWith('/user')) {
        return jsonResponse({
          id: 42,
          login: 'octocat',
          name: 'The Octocat',
          email: 'octocat@github.com',
          avatar_url: 'https://example.com/octo.png',
        });
      }
      if (url.endsWith('/user/emails')) {
        return jsonResponse([{ email: 'octocat@github.com', primary: true, verified: true }]);
      }
      return jsonResponse({ error: 'unexpected ' + url }, 404);
    };
    app = createApp(new PtyManager(), db, { clientId: 'client-test', clientSecret: 'secret', fetchFn });
  });

  afterEach(async () => {
    await db.close();
  });

  it('reports SSO enabled when a GitHub client id is configured', async () => {
    const res = await app.request('/api/sso/status');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.enabled).toBe(true);
    expect(body.provider).toBe('github');
  });

  it('starts a device-flow login without a machine token', async () => {
    const res = await app.request('/api/sso/github/start', { method: 'POST' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.userCode).toBe('ABCD-1234');
    expect(body.deviceCode).toBe('dev-1');
  });

  it('creates a session cookie after a successful poll', async () => {
    const res = await app.request('/api/sso/github/poll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceCode: 'dev-1' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ready');
    expect(body.user.login).toBe('octocat');
    const cookie = res.headers.get('set-cookie') || '';
    expect(cookie).toContain('bigcode_sso=');

    const me = await app.request('/api/sso/me', { headers: { Cookie: cookie.split(';')[0] } });
    const meBody = await me.json();
    expect(meBody.user.login).toBe('octocat');
  });

  it('lets an SSO cookie call protected APIs', async () => {
    const poll = await app.request('/api/sso/github/poll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceCode: 'dev-1' }),
    });
    const cookie = (poll.headers.get('set-cookie') || '').split(';')[0];
    const res = await app.request('/api/logs', { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.logs)).toBe(true);
  });

  it('still accepts the local machine token', async () => {
    const res = await app.request('/api/logs/stats', { headers: { 'X-ACT-Token': AUTH_TOKEN } });
    expect(res.status).toBe(200);
  });
});

describe('SsoService state', () => {
  it('rejects a reused or unknown OAuth state', async () => {
    const db = new Database(':memory:');
    await db.init();
    const sso = new SsoService(db, { clientId: 'x' });
    const { state } = sso.createAuthorizeUrl('http://localhost/callback');
    expect(sso.consumeState(state)).toBe(true);
    expect(sso.consumeState(state)).toBe(false);
    expect(sso.consumeState('nope')).toBe(false);
    await db.close();
  });
});
