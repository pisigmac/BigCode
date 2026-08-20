import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager, PtySession } from './ptyManager.js';
import { Database } from './database.js';
import { CommandInterceptor } from './commandInterceptor.js';
import { ContextWatcher } from './contextWatcher.js';
import { globalAgentRegistry } from './agentRegistry.js';
import { globalPersonaRegistry } from './personaRegistry.js';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

import { getBigCodeFilePath } from './paths.js';
import {
  SsoService,
  SSO_COOKIE,
  clearSsoCookieHeader,
  parseCookie,
  readSsoConfig,
  ssoCookieHeader,
  type GitHubOAuthConfig,
} from './sso.js';
import { buildRelationshipGraph, getFileContext } from './relationshipGraph.js';
import type { SsoUserRecord } from './database.js';
import { PAIR_COOKIE, pairCookieHeader, pairing } from './pairing.js';
import { guardBridge } from './guardBridge.js';
import { parseTargetFromSearch } from './hostTarget.js';
import { exec, execSync } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

function isLoopbackHost(host?: string): boolean {
  const h = (host || '').split(':')[0].toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const AUTH_TOKEN = process.env.ACT_TOKEN || crypto.randomBytes(16).toString('hex');
if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  try {
    fs.writeFileSync(getBigCodeFilePath('.act-token'), AUTH_TOKEN, { mode: 0o600 });
  } catch (e) {
    // ignore
  }
}

export function formatHandoffPayload(cwd?: string, gitDiff?: string, lastError?: string): string {
  const safeCwd = typeof cwd === 'string' ? cwd : '';
  const safeGitDiff = typeof gitDiff === 'string' ? gitDiff : '';
  const safeLastError = typeof lastError === 'string' ? lastError : '';
  return `\n[Handoff Context]:\nActive CWD: ${safeCwd}\nUncommitted changes: ${safeGitDiff}\nErrors captured: ${safeLastError}\n\n`;
}

const SSO_PUBLIC_PATHS = new Set([
  '/api/sso/status',
  '/api/sso/github/start',
  '/api/sso/github/poll',
  '/api/sso/github/authorize',
  '/api/sso/github/callback',
  '/api/session/bootstrap',
]);

const sessionSockets = new Map<string, WebSocket>();

function pairTokenFromCookie(cookieHeader?: string): string {
  return parseCookie(cookieHeader, PAIR_COOKIE);
}

export function createApp(ptyManager: PtyManager, db?: Database, ssoConfig?: GitHubOAuthConfig | null) {
  const app = new Hono();
  const database = db || new Database();
  const resolvedSso = ssoConfig === undefined ? readSsoConfig() : ssoConfig;
  const sso = new SsoService(database, resolvedSso);
  CommandInterceptor.loadCustomRules();

  const readSsoToken = (c: any): string => {
    const bearer = c.req.header('Authorization') || '';
    if (bearer.toLowerCase().startsWith('bearer ')) {
      const raw = bearer.slice(7).trim();
      if (raw && raw !== AUTH_TOKEN) return raw;
    }
    return parseCookie(c.req.header('Cookie'), SSO_COOKIE);
  };

  const resolveUser = async (c: any): Promise<SsoUserRecord | null> => {
    const token = readSsoToken(c);
    if (!token) return null;
    return sso.getUser(token);
  };

  app.get('/health', (c) => c.json({ status: 'ok' }));

  app.get('/api/session/bootstrap', (c) => {
    if (!isLoopbackHost(c.req.header('host'))) {
      return c.json({ success: false, error: 'bootstrap only on localhost' }, 403);
    }
    const token = pairing.issueSession();
    c.header('Set-Cookie', pairCookieHeader(token));
    return c.json({ success: true, mode: 'cookie' });
  });

  app.get('/pair', (c) => {
    const code = new URL(c.req.url).searchParams.get('c') || '';
    const token = pairing.consumeCode(code);
    if (!token) {
      return c.html('<html><body>Pairing code expired or already used. <a href="/">Back</a></body></html>', 400);
    }
    c.header('Set-Cookie', pairCookieHeader(token));
    return c.redirect('/');
  });

  app.use('/api/*', async (c, next) => {
    if (SSO_PUBLIC_PATHS.has(c.req.path)) {
      return next();
    }

    const machineToken = c.req.query('token') || c.req.header('X-ACT-Token');
    if (machineToken === AUTH_TOKEN) {
      return next();
    }

    const user = await resolveUser(c);
    if (user) {
      return next();
    }

    const pairTok = pairTokenFromCookie(c.req.header('Cookie'));
    if (pairing.isSessionValid(pairTok)) {
      return next();
    }

    if (c.req.path === '/api/sso/me' || c.req.path === '/api/sso/logout') {
      return next();
    }

    return c.json({ success: false, error: 'Unauthorized: Invalid authentication token' }, 401);
  });

  app.get('/api/sso/status', (c) => {
    return c.json({
      success: true,
      enabled: sso.isEnabled(),
      provider: sso.isEnabled() ? 'github' : null,
      required: process.env.BIGCODE_SSO_REQUIRED === 'true',
    });
  });

  app.get('/api/sso/me', async (c) => {
    const user = await resolveUser(c);
    return c.json({ success: true, user, local: !sso.isEnabled() });
  });

  app.post('/api/sso/github/start', async (c) => {
    if (!sso.isEnabled()) {
      return c.json({ success: false, error: 'GitHub SSO is not configured. Set GITHUB_CLIENT_ID.' }, 400);
    }
    try {
      const device = await sso.startDevice();
      return c.json({
        success: true,
        userCode: device.userCode,
        verificationUri: device.verificationUri,
        verificationUriComplete: device.verificationUriComplete,
        deviceCode: device.deviceCode,
        interval: device.interval,
        expiresIn: device.expiresIn,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'SSO start failed' }, 400);
    }
  });

  app.post('/api/sso/github/poll', async (c) => {
    try {
      const body = await c.req.json().catch(() => ({}));
      const deviceCode = body?.deviceCode;
      if (!deviceCode || typeof deviceCode !== 'string') {
        return c.json({ success: false, error: 'deviceCode is required' }, 400);
      }
      const result = await sso.pollDevice(deviceCode);
      if (result.status === 'ready' && result.sessionToken && result.user) {
        await database.logEvent('SSO_LOGIN', `GitHub login: ${result.user.login}`, {
          kind: 'SSO_LOGIN',
          userId: result.user.id,
          userLogin: result.user.login,
        });
        c.header('Set-Cookie', ssoCookieHeader(result.sessionToken));
        return c.json({ success: true, status: 'ready', user: result.user });
      }
      return c.json({ success: true, status: result.status, error: result.error || null });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'SSO poll failed' }, 400);
    }
  });

  app.get('/api/sso/github/authorize', (c) => {
    if (!sso.isEnabled()) {
      return c.json({ success: false, error: 'GitHub SSO is not configured' }, 400);
    }
    const url = new URL(c.req.url);
    const redirectUri = `${url.origin}/api/sso/github/callback`;
    const { url: authorizeUrl } = sso.createAuthorizeUrl(redirectUri);
    return c.redirect(authorizeUrl);
  });

  app.get('/api/sso/github/callback', async (c) => {
    const url = new URL(c.req.url);
    const code = url.searchParams.get('code') || '';
    const state = url.searchParams.get('state') || '';
    if (!code || !sso.consumeState(state)) {
      return c.html('<html><body>SSO failed: invalid state. <a href="/">Back</a></body></html>', 400);
    }
    try {
      const redirectUri = `${url.origin}/api/sso/github/callback`;
      const { sessionToken, user } = await sso.exchangeCode(code, redirectUri);
      await database.logEvent('SSO_LOGIN', `GitHub login: ${user.login}`, {
        kind: 'SSO_LOGIN',
        userId: user.id,
        userLogin: user.login,
      });
      c.header('Set-Cookie', ssoCookieHeader(sessionToken));
      return c.redirect('/');
    } catch (err: any) {
      return c.html(`<html><body>SSO failed: ${String(err?.message || err)}. <a href="/">Back</a></body></html>`, 400);
    }
  });

  app.post('/api/sso/logout', async (c) => {
    const token = readSsoToken(c);
    const user = token ? await sso.getUser(token) : null;
    if (token) await sso.logout(token);
    if (user) {
      await database.logEvent('SSO_LOGOUT', `GitHub logout: ${user.login}`, {
        kind: 'SSO_LOGOUT',
        userId: user.id,
        userLogin: user.login,
      });
    }
    c.header('Set-Cookie', clearSsoCookieHeader());
    return c.json({ success: true });
  });

  app.get('/api/logs', async (c) => {
    const kind = c.req.query('kind') || undefined;
    const logs = await database.queryAudit({ kind, limit: 200 });
    return c.json({ success: true, logs });
  });

  app.get('/api/logs/stats', async (c) => {
    const stats = await database.auditStats();
    return c.json({ success: true, ...stats });
  });

  app.get('/api/graph', async (c) => {
    try {
      const [pins, events] = await Promise.all([database.getPins(), database.getEvents()]);
      const graph = await buildRelationshipGraph(process.cwd(), { pins, events });
      return c.json({ success: true, graph });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'graph failed' }, 500);
    }
  });

  app.get('/api/graph/file', async (c) => {
    const rel = c.req.query('path') || '';
    if (!rel) return c.json({ success: false, error: 'path is required' }, 400);
    try {
      const [pins, events] = await Promise.all([database.getPins(), database.getEvents()]);
      const graph = await buildRelationshipGraph(process.cwd(), { pins, events });
      const ctx = await getFileContext(process.cwd(), rel, graph);
      return c.json({ success: true, context: ctx });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'file context failed' }, 500);
    }
  });

  app.post('/api/handoff', async (c) => {
    try {
      const body = await c.req.json();
      const { sourceId, targetId, cwd, gitDiff, lastError } = body && typeof body === 'object' ? body : {};

      if (!targetId || typeof targetId !== 'string') {
        return c.json({ success: false, error: 'targetId is required' }, 400);
      }

      let targetSession = ptyManager.getSession(targetId);
      if (!targetSession) {
        // Fallback: resolve active session by matching agent name (e.g. 'claude', 'agy')
        const allSessions = ptyManager.listSessions();
        const matchedTarget = allSessions.find((s) => s.agent.toLowerCase() === targetId.toLowerCase() || s.id === targetId);
        if (matchedTarget) {
          targetSession = ptyManager.getSession(matchedTarget.id);
        }
      }

      if (!targetSession) {
        return c.json({ success: false, error: 'Session not found' }, 404);
      }

      let effectiveSourceId = typeof sourceId === 'string' ? sourceId : '';
      if (effectiveSourceId && !ptyManager.getSession(effectiveSourceId)) {
        const allSessions = ptyManager.listSessions();
        const matchedSource = allSessions.find((s) => s.agent.toLowerCase() === effectiveSourceId.toLowerCase());
        if (matchedSource) {
          effectiveSourceId = matchedSource.id;
        }
      }

      let effectiveGitDiff = typeof gitDiff === 'string' ? gitDiff : '';
      let effectiveLastError = typeof lastError === 'string' ? lastError : '';
      const targetCwd = typeof cwd === 'string' ? cwd : process.cwd();

      if (!effectiveGitDiff || !effectiveLastError) {
        try {
          const workspaceState = await ContextWatcher.getWorkspaceStateAsync(targetCwd);
          if (!effectiveGitDiff) effectiveGitDiff = workspaceState.gitDiff;
          if (!effectiveLastError) effectiveLastError = workspaceState.lastError;
        } catch (e) {
          // ignore
        }
      }

      const sourceScrollback = (typeof sourceId === 'string' && sourceId) ? ptyManager.getScrollback(sourceId, 50) : '';

      let payload = formatHandoffPayload(targetCwd, effectiveGitDiff, effectiveLastError);
      if (sourceScrollback) {
        payload += `[Source ${sourceId} Scrollback Snippet]:\n${sourceScrollback.slice(-800)}\n\n`;
      }

      targetSession.shell.write(payload);
      database.logEvent('HANDOFF', `Context transferred from ${sourceId || 'client'} to ${targetId}`);
      return c.json({ success: true, message: `Context injected into session ${targetId}` });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Invalid request' }, 400);
    }
  });

  app.get('/api/pins', async (c) => {
    try {
      const pins = await database.getPins();
      return c.json({ success: true, pins });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Failed to fetch pins' }, 500);
    }
  });

  app.post('/api/pins', async (c) => {
    try {
      const body = await c.req.json();
      const { id, title, type, content, timestamp } = body || {};
      if (!title || !content) {
        return c.json({ success: false, error: 'title and content are required' }, 400);
      }
      const pin = await database.createPin({
        id: id || `pin-${Date.now()}`,
        title,
        type: type || 'snippet',
        content,
        timestamp: timestamp || new Date().toISOString(),
      });
      database.logEvent('PIN_CREATED', `Pinned: ${title}`);
      return c.json({ success: true, pin });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Failed to create pin' }, 400);
    }
  });

  app.delete('/api/pins/:id', async (c) => {
    try {
      const id = c.req.param('id');
      await database.deletePin(id);
      return c.json({ success: true, message: `Pin ${id} deleted` });
    } catch (err: any) {
      return c.json({ success: false, error: err?.message || 'Failed to delete pin' }, 500);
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

  app.get('/api/agents', (c) => {
    const agents = globalAgentRegistry.listAgents();
    return c.json({ success: true, agents });
  });

  app.get('/api/workspace-status', (c) => {
    const sessionId = c.req.query('sessionId');
    if (!sessionId) {
      return c.json({ success: false, error: 'No sessionId provided' });
    }
    const session = ptyManager.getSession(sessionId);
    if (!session) {
      return c.json({ success: false, error: 'No active session found' });
    }
    let cwd = session.cwd;
    if (process.platform === 'linux' && session.shell.pid) {
      try {
        cwd = fs.readlinkSync(`/proc/${session.shell.pid}/cwd`);
      } catch (e) {}
    }
    let gitBranch = 'main';
    try {
      gitBranch = execSync('git branch --show-current', { cwd, encoding: 'utf8' }).trim() || 'main';
    } catch (e) {}

    return c.json({ success: true, cwd, gitBranch });
  });

  app.get('/api/targets/docker', async (c) => {
    try {
      const { stdout } = await execAsync("docker ps --format '{{.ID}}\t{{.Names}}\t{{.Image}}\t{{.Status}}'", {
        timeout: 4000,
      });
      const containers = stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [id, name, image, ...rest] = line.split('\t');
          return { id, name, image, status: rest.join('\t') };
        });
      return c.json({ success: true, containers });
    } catch {
      return c.json({ success: true, containers: [], error: 'docker not available' });
    }
  });

  app.get('/api/targets/k8s', async (c) => {
    const ns = c.req.query('namespace') || 'default';
    try {
      const { stdout } = await execAsync(`kubectl get pods -n ${JSON.stringify(ns)} --no-headers`, { timeout: 5000 });
      const pods = stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const cols = line.trim().split(/\s+/);
          return { name: cols[0], ready: cols[1], status: cols[2], restarts: cols[3] };
        });
      return c.json({ success: true, namespace: ns, pods });
    } catch {
      return c.json({ success: true, namespace: ns, pods: [], error: 'kubectl not available' });
    }
  });

  app.get('/api/personas', (c) => {
    const personas = globalPersonaRegistry.listPersonas();
    return c.json({ success: true, personas });
  });

  app.get('/api/network-info', (c) => {
    const interfaces = os.networkInterfaces();
    let localIp = '127.0.0.1';
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIp = iface.address;
          break;
        }
      }
    }
    const hostHeader = c.req.header('host') || '127.0.0.1:8080';
    const port = hostHeader.includes(':') ? hostHeader.split(':').pop() : '8080';
    const issued = pairing.issueCode();
    const url = `http://${localIp}:${port}/pair?c=${issued.code}`;
    return c.json({
      success: true,
      localIp,
      port,
      url,
      expiresIn: issued.expiresIn,
    });
  });

  app.get('/api/workspace/files', async (c) => {
    try {
      const state = await ContextWatcher.getWorkspaceStateAsync(process.cwd());
      return c.json({ success: true, workspace: state, gitBranch: (state as any).gitBranch || (state as any).activeBranch || 'main' });
    } catch (e: any) {
      return c.json({ success: false, error: e?.message || 'Failed to fetch workspace files' }, 500);
    }
  });

  // ENH-06: Custom Interceptor Safety Rules API
  app.get('/api/interceptor/rules', (c) => {
    return c.json({ success: true, rules: CommandInterceptor.getCustomRules() });
  });

  // BIZ-04: SIEM Compliance Audit Stream Endpoint
  app.get('/api/audit/stream', (c) => {
    try {
      const auditFile = getBigCodeFilePath('.act-audit.jsonl');
      if (fs.existsSync(auditFile)) {
        const content = fs.readFileSync(auditFile, 'utf-8');
        return c.text(content, 200, { 'Content-Type': 'application/x-ndjson' });
      }
    } catch (e) {}
    return c.text('', 200);
  });

  app.post('/api/interceptor/rules', async (c) => {
    try {
      const body = await c.req.json();
      const rule = body?.rule;
      if (!rule || typeof rule !== 'string') {
        return c.json({ success: false, error: 'Missing rule string' }, 400);
      }
      const added = CommandInterceptor.addCustomRule(rule);
      return c.json({ success: added, rules: CommandInterceptor.getCustomRules() });
    } catch (e: any) {
      return c.json({ success: false, error: e?.message || 'Invalid payload' }, 400);
    }
  });

  app.delete('/api/interceptor/rules', async (c) => {
    try {
      const body = await c.req.json();
      const rule = body?.rule;
      if (!rule || typeof rule !== 'string') {
        return c.json({ success: false, error: 'Missing rule string' }, 400);
      }
      const removed = CommandInterceptor.removeCustomRule(rule);
      return c.json({ success: removed, rules: CommandInterceptor.getCustomRules() });
    } catch (e: any) {
      return c.json({ success: false, error: e?.message || 'Invalid payload' }, 400);
    }
  });

  const getClientDistDir = (): string => {
    const asarClientDir = path.resolve(__dirname, '../client');
    if (fs.existsSync(asarClientDir)) {
      return asarClientDir;
    }
    const cwdClientDir = path.resolve(process.cwd(), 'dist/client');
    if (fs.existsSync(cwdClientDir)) {
      return cwdClientDir;
    }
    return path.resolve(process.cwd(), 'dist/client');
  };

  const clientDir = getClientDistDir();

  app.get('*', async (c, next) => {
    if (c.req.path.startsWith('/api') || c.req.path.startsWith('/ws') || c.req.path === '/health') {
      return next();
    }
    const reqPath = c.req.path === '/' ? '/index.html' : c.req.path;
    const filePath = path.join(clientDir, reqPath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      try {
        const content = fs.readFileSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes: Record<string, string> = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'application/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.json': 'application/json',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon',
          '.woff': 'font/woff',
          '.woff2': 'font/woff2',
          '.ttf': 'font/ttf',
        };
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        if (ext === '.html') {
          const html = content.toString('utf-8');
          if (isLoopbackHost(c.req.header('host'))) {
            c.header('Set-Cookie', pairCookieHeader(pairing.issueSession()));
          }
          return c.html(html);
        }
        return c.body(content, 200, { 'Content-Type': contentType });
      } catch (e) {
        // fallback
      }
    }
    return next();
  });

  return app;
}

const authFailuresMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authFailuresMap.get(ip);
  if (!entry || now > entry.resetAt) {
    authFailuresMap.set(ip, { count: 1, resetAt: now + 60000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count++;
  return true;
}

export function startServerWithPortFallback(fetchHandler: any, defaultPort: number = 8080, maxTries: number = 10) {
  let currentPort = defaultPort;
  let server: any = null;

  for (let i = 0; i < maxTries; i++) {
    try {
      server = serve({ fetch: fetchHandler, port: currentPort });
      try {
        fs.writeFileSync(getBigCodeFilePath('.act-port'), currentPort.toString(), { mode: 0o600 });
      } catch (e) {}
      console.log(`ACT server running on http://localhost:${currentPort}`);
      return { server, port: currentPort };
    } catch (err: any) {
      if (err?.code === 'EADDRINUSE') {
        console.warn(`Port ${currentPort} in use, trying ${currentPort + 1}...`);
        currentPort++;
      } else {
        throw err;
      }
    }
  }
  return { server, port: currentPort };
}

export function handleWebSocketConnection(ws: WebSocket, request: any, ptyManager: PtyManager, db?: Database) {
  const targetDb = db || database;
  const url = new URL(request.url || '', 'http://localhost');
  const sessionId = url.searchParams.get('sessionId') || 'default';
  let agent = url.searchParams.get('agent') || 'bash';
  if (agent.toLowerCase() === 'agy') {
    agent = 'antigravity';
  }
  const cwd = url.searchParams.get('cwd') || process.cwd();
  const target = parseTargetFromSearch(url.searchParams);

  let pendingCommand: string | null = null;
  let lineBuffer = '';
  let outputBuffer = '';
  let pendingOutputBuffer = '';
  let outputFlushTimer: NodeJS.Timeout | null = null;
  let lastFailureTriggerTime = 0;

  // Session Recovery & Reattachment
  let session = ptyManager.reattachSession(sessionId);
  if (session && session.agent !== agent) {
    ptyManager.killSession(sessionId);
    session = undefined;
  }
  if (!session) {
    try {
      session = ptyManager.createSession(sessionId, agent, cwd, (exitInfo) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'exit', exitCode: exitInfo.exitCode, signal: exitInfo.signal }));
          ws.close();
        }
      }, false, target);
    } catch (err: any) {
      console.error('Failed to create PTY session:', err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: err?.message || 'Failed to create PTY session' }));
      }
      ws.close();
      return;
    }
  } else {
    // Replay scrollback buffer on reattachment
    const scrollbackText = session.scrollback.join('');
    if (scrollbackText && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data: scrollbackText }));
    }
  }

  sessionSockets.set(sessionId, ws);
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type: 'session_info',
      agent: session.agent,
      resolvedCommand: session.resolvedCommand,
      requestedCommand: session.requestedCommand,
      fellBack: session.fellBack,
      target: session.target,
    }));
  }

  const flushOutput = () => {
    if (pendingOutputBuffer && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data: pendingOutputBuffer }));
      pendingOutputBuffer = '';
    }
    outputFlushTimer = null;
  };

  session.shell.onData((data) => {
    // High-frequency PTY Output Throttling (60 FPS / 16ms flush or 16KB cap)
    pendingOutputBuffer += data;
    if (pendingOutputBuffer.length > 16384) {
      if (outputFlushTimer) clearTimeout(outputFlushTimer);
      flushOutput();
    } else if (!outputFlushTimer) {
      outputFlushTimer = setTimeout(flushOutput, 16);
    }

    // Autopilot Live Test Failure Detection
    outputBuffer += data;
    if (outputBuffer.length > 5000) {
      outputBuffer = outputBuffer.slice(-2500);
    }

    const failurePatterns = [
      /\bFAIL\b/,
      /Tests failed/i,
      /Test suite failed/i,
      /AssertionError/i,
      /ERR!/i,
    ];

    const now = Date.now();
    if (now - lastFailureTriggerTime > 10000) {
      const hasFailure = failurePatterns.some((pattern) => pattern.test(outputBuffer));
      if (hasFailure) {
        lastFailureTriggerTime = now;
        const cleanOutput = outputBuffer.replace(/\u001b\[[0-9;]*m/g, '').slice(-1000);
        outputBuffer = ''; // Clear buffer to prevent duplicate re-triggers on old output

        const allSessions = ptyManager.listSessions();
        const targetSessionInfo = allSessions.find((s) => s.id !== sessionId) || allSessions[0];

        if (targetSessionInfo && targetSessionInfo.id !== sessionId) {
          const targetSession = ptyManager.getSession(targetSessionInfo.id);
          if (targetSession) {
            let gitDiff = '';
            try {
              gitDiff = ContextWatcher.getWorkspaceState(cwd).gitDiff;
            } catch (e) {}

            const payload = `\n[AUTOPILOT TRIGGER - TEST FAILURE DETECTED IN ${sessionId} (${agent})]:\n` +
              `Recent output:\n${cleanOutput}\n` +
              (gitDiff ? `Uncommitted changes:\n${gitDiff}\n` : '') +
              `Please analyze this failure and suggest code fixes for ${sessionId}.\n\n`;

            targetSession.shell.write(payload);
            if (targetDb) {
              try {
                targetDb.logEvent('AUTOPILOT_TRIGGER', `Test failure in ${sessionId} piped to ${targetSessionInfo.id}`);
              } catch (e) {}
            }
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'autopilot_event',
                sourceId: sessionId,
                targetId: targetSessionInfo.id,
                reason: 'TEST_FAILURE'
              }));
            }
          }
        }
      }
    }
  });

  ws.on('message', (message: WebSocket.RawData) => {
    try {
      const messageStr = typeof message === 'string' ? message : message.toString();
      const parsed = JSON.parse(messageStr);
      if (parsed && typeof parsed === 'object') {
        if (parsed.type === 'input' && typeof parsed.data === 'string') {
          const input = parsed.data;

          for (let i = 0; i < input.length; i++) {
            const char = input[i];

            if (char === '\r' || char === '\n') {
              const fullCommand = lineBuffer.trim();
              lineBuffer = '';

              if (fullCommand && CommandInterceptor.isDangerous(fullCommand)) {
                pendingCommand = fullCommand;
                if (targetDb) {
                  try {
                    targetDb.logEvent('COMMAND_INTERCEPT', JSON.stringify({ sessionId, agent, command: fullCommand }), {
                      kind: 'COMMAND_INTERCEPT',
                      sessionId,
                      agent,
                      command: fullCommand,
                    });
                  } catch (e) {}
                }
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: 'intercept', command: fullCommand }));
                }
                return;
              } else {
                if (fullCommand && targetDb) {
                  try {
                    targetDb.logEvent('COMMAND_EXEC', JSON.stringify({ sessionId, agent, command: fullCommand }), {
                      kind: 'COMMAND_EXEC',
                      sessionId,
                      agent,
                      command: fullCommand,
                    });
                  } catch (e) {
                    // ignore
                  }
                }
                session.shell.write('\r');
              }
            } else if (char === '\x7f' || char === '\b') {
              if (lineBuffer.length > 0) {
                lineBuffer = lineBuffer.slice(0, -1);
              }
              session.shell.write(char);
            } else if (char === '\x03') { // Ctrl+C
              lineBuffer = '';
              session.shell.write('\x03');
            } else if (char.length === 1 && char >= ' ') {
              lineBuffer += char;
              session.shell.write(char);
            } else {
              session.shell.write(char);
            }
          }

          // Check if non-newline input block (e.g. pasted command without trailing newline) is dangerous
          if (lineBuffer && CommandInterceptor.isDangerous(lineBuffer.trim())) {
            const fullCommand = lineBuffer.trim();
            pendingCommand = fullCommand;
            lineBuffer = '';
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'intercept', command: fullCommand }));
            }
          }
        } else if (parsed.type === 'authorize') {
          if (typeof parsed.holdId === 'string' && parsed.holdId) {
            guardBridge.decide(parsed.holdId, true);
            if (targetDb) {
              try {
                targetDb.logEvent('COMMAND_AUTHORIZE', JSON.stringify({ sessionId, holdId: parsed.holdId }), {
                  kind: 'COMMAND_AUTHORIZE',
                  sessionId,
                  agent,
                });
              } catch (e) {}
            }
          } else if (pendingCommand) {
            if (targetDb) {
              try {
                targetDb.logEvent('COMMAND_EXEC', JSON.stringify({ sessionId, agent, command: pendingCommand, authorized: true }));
              } catch (e) {}
            }
            guardBridge.markAllowed(sessionId, pendingCommand);
            session.shell.write('\r');
            pendingCommand = null;
          } else {
            console.warn('Received authorize frame without pending command');
          }
        } else if (parsed.type === 'deny') {
          if (typeof parsed.holdId === 'string' && parsed.holdId) {
            guardBridge.decide(parsed.holdId, false);
          }
          if (pendingCommand) {
            session.shell.write('\x03'); // Send Ctrl+C to cancel staged line in bash
            pendingCommand = null;
          }
          lineBuffer = '';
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
    if (outputFlushTimer) clearTimeout(outputFlushTimer);
    ptyManager.detachSession(sessionId, 300000);
  });

  ws.on('close', () => {
    if (outputFlushTimer) clearTimeout(outputFlushTimer);
    if (sessionSockets.get(sessionId) === ws) sessionSockets.delete(sessionId);
    ptyManager.detachSession(sessionId, 300000);
  });
}

export function setupWebSocketServer(wss: WebSocketServer, ptyManager: PtyManager, db?: Database) {
  wss.on('connection', (ws: WebSocket, request) => {
    handleWebSocketConnection(ws, request, ptyManager, db);
  });
}

const ptyManager = new PtyManager();
export const database = new Database(getBigCodeFilePath('act.db'));
export const app = createApp(ptyManager, database);

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  guardBridge.onHold = (sessionId, holdId, command) => {
    const sock = sessionSockets.get(sessionId);
    if (sock && sock.readyState === WebSocket.OPEN) {
      sock.send(JSON.stringify({ type: 'intercept', command, holdId, source: 'agent' }));
    }
    database.logEvent('COMMAND_INTERCEPT', JSON.stringify({ sessionId, command, source: 'agent' }), {
      kind: 'COMMAND_INTERCEPT',
      sessionId,
      command,
    });
  };
  guardBridge.start().catch((err) => console.error('guard bridge failed', err));

  const { server, port } = startServerWithPortFallback(app.fetch, 8080);
  console.log(`ACT Auth Token: ${AUTH_TOKEN}`);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request: any, socket: any, head: any) => {
    const clientIp = request.socket?.remoteAddress || '127.0.0.1';
    const url = new URL(request.url || '', 'http://localhost');
    const token = url.searchParams.get('token');
    const pairTok = pairTokenFromCookie(request.headers?.cookie);

    const agent = url.searchParams.get('agent') || 'bash';

    if (agent !== 'bash' && !checkRateLimit(clientIp)) {
      database.logEvent('AUTH_FAILURE', JSON.stringify({ reason: 'RATE_LIMIT_EXCEEDED', ip: clientIp }));
      socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
      socket.destroy();
      return;
    }

    const allowed = url.pathname === '/ws' && (token === AUTH_TOKEN || pairing.isSessionValid(pairTok));
    if (allowed) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      database.logEvent('AUTH_FAILURE', JSON.stringify({ reason: 'INVALID_TOKEN', ip: clientIp }));
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
    }
  });

  setupWebSocketServer(wss, ptyManager, database);
}
