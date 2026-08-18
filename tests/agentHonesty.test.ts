import { describe, it, expect } from 'vitest';
import { AgentRegistry } from '../src/server/agentRegistry.js';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';

describe('first-run agent honesty', () => {
  it('marks missing CLIs unavailable and resolves them to bash', () => {
    const reg = new AgentRegistry();
    const listed = reg.listAgents();
    expect(listed.some((a) => a.id === 'bash')).toBe(true);
    const ghost = listed.find((a) => a.id === 'antigravity');
    if (ghost && !ghost.available) {
      const resolved = reg.resolveCommand('antigravity');
      expect(resolved.fellBack).toBe(true);
      expect(resolved.command).toBe('bash');
    }
    expect(reg.resolveCommand('bash').fellBack).toBe(false);
  });

  it('GET /api/agents includes available flags', async () => {
    const app = createApp(new PtyManager());
    const res = await app.request('/api/agents', { headers: { 'X-ACT-Token': AUTH_TOKEN } });
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.agents)).toBe(true);
    for (const a of body.agents) {
      expect(typeof a.available).toBe('boolean');
    }
  });

  it('PTY session records fallback metadata', () => {
    const mgr = new PtyManager();
    const sess = mgr.createSession('honest-1', 'this-agent-does-not-exist', process.cwd());
    expect(sess.fellBack).toBe(true);
    expect(sess.resolvedCommand).toBe('bash');
    const listed = mgr.listSessions();
    expect(listed[0].fellBack).toBe(true);
    mgr.killSession('honest-1');
  });
});
