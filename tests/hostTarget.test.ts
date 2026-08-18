import { describe, it, expect } from 'vitest';
import { parseTargetFromSearch, resolveTargetSpawn, targetLabel, targetQuery } from '../src/server/hostTarget.js';
import { SHIMMED_TOOLS } from '../src/server/guardShims.js';

describe('remote pane spawn', () => {
  it('builds ssh -tt BatchMode', () => {
    const r = resolveTargetSpawn({ kind: 'ssh', user: 'deploy', host: 'box', port: 2222 }, 'bash', []);
    expect(r.command).toBe('ssh');
    expect(r.args).toContain('-tt');
    expect(r.args).toContain('deploy@box');
    expect(r.args).toContain('2222');
  });

  it('builds docker exec -it', () => {
    const r = resolveTargetSpawn({ kind: 'docker', container: 'api' }, 'bash', []);
    expect(r.command).toBe('docker');
    expect(r.args).toEqual(['exec', '-it', 'api', 'sh']);
  });

  it('builds kubectl exec', () => {
    const r = resolveTargetSpawn({ kind: 'k8s', namespace: 'prod', pod: 'web-0' }, 'bash', []);
    expect(r.command).toBe('kubectl');
    expect(r.args).toContain('web-0');
    expect(r.args).toContain('prod');
    expect(r.args.at(-1)).toBe('sh');
  });

  it('throws when required fields are missing', () => {
    expect(() => resolveTargetSpawn({ kind: 'ssh' }, 'bash', [])).toThrow(/host/);
    expect(() => resolveTargetSpawn({ kind: 'docker' }, 'bash', [])).toThrow(/container/);
    expect(() => resolveTargetSpawn({ kind: 'k8s' }, 'bash', [])).toThrow(/pod/);
  });

  it('round-trips query params', () => {
    const q = targetQuery({ kind: 'ssh', user: 'a', host: 'b' });
    const t = parseTargetFromSearch(new URLSearchParams(q.replace(/^&/, '')));
    expect(t.kind).toBe('ssh');
    expect(t.user).toBe('a');
    expect(t.host).toBe('b');
    expect(targetLabel(t)).toBe('a@b');
  });

  it('shims common destructive tools', () => {
    expect(SHIMMED_TOOLS).toContain('rm');
    expect(SHIMMED_TOOLS).toContain('git');
    expect(SHIMMED_TOOLS).toContain('kubectl');
    expect(SHIMMED_TOOLS).toContain('docker');
  });
});
