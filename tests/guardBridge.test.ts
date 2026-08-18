import { describe, it, expect, afterEach } from 'vitest';
import { GuardBridge } from '../src/server/guardBridge.js';
import { CommandInterceptor } from '../src/server/commandInterceptor.js';

describe('agent/shell command guard', () => {
  const bridges: GuardBridge[] = [];
  afterEach(async () => {
    await Promise.all(bridges.map((b) => b.close()));
    bridges.length = 0;
  });

  it('allows a safe command immediately', async () => {
    const g = new GuardBridge();
    bridges.push(g);
    await expect(g.check('s1', 'ls -la')).resolves.toBe(true);
  });

  it('holds a destructive command until authorized', async () => {
    const g = new GuardBridge();
    bridges.push(g);
    let holdId = '';
    g.onHold = (_sid, id) => {
      holdId = id;
      setTimeout(() => g.decide(id, true), 20);
    };
    await expect(g.check('s1', 'rm -rf /tmp/x')).resolves.toBe(true);
    expect(holdId).toBeTruthy();
  });

  it('denies when the hold is rejected', async () => {
    const g = new GuardBridge();
    bridges.push(g);
    g.onHold = (_sid, id) => {
      g.decide(id, false);
    };
    await expect(g.check('s1', 'git push --force origin main')).resolves.toBe(false);
  });

  it('HTTP /check requires the secret and honors allow-once after authorize', async () => {
    const g = new GuardBridge();
    bridges.push(g);
    await g.start();
    g.onHold = (_sid, id) => g.decide(id, true);

    const denied = await fetch(`${g.url}/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 's', command: 'sudo ls' }),
    });
    expect(denied.status).toBe(401);

    const ok = await fetch(`${g.url}/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Guard-Secret': g.secret },
      body: JSON.stringify({ sessionId: 's', command: 'sudo ls' }),
    });
    expect(ok.status).toBe(200);
    expect((await ok.json()).allow).toBe(true);
    expect(CommandInterceptor.isDangerous('sudo ls')).toBe(true);
  });
});
