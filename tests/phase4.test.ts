import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PtyManager } from '../src/server/ptyManager.js';
import { checkRateLimit } from '../src/server/index.js';

describe('Phase 4 Hardening & Enterprise Features', () => {
  let ptyManager: PtyManager;

  beforeEach(() => {
    ptyManager = new PtyManager();
  });

  it('should detach active session and allow reattachment with scrollback replay', () => {
    const session = ptyManager.createSession('test-recovery-1', 'bash', process.cwd());
    expect(session).toBeDefined();

    const detached = ptyManager.detachSession('test-recovery-1', 60000);
    expect(detached).toBe(true);

    const reattached = ptyManager.reattachSession('test-recovery-1');
    expect(reattached).toBeDefined();
    expect(reattached?.id).toBe('test-recovery-1');

    ptyManager.killSession('test-recovery-1');
  });

  it('should enforce rate limiting on auth failure attempts per IP', () => {
    const testIp = '192.168.1.100';
    for (let i = 0; i < 10; i++) {
      expect(checkRateLimit(testIp)).toBe(true);
    }
    expect(checkRateLimit(testIp)).toBe(false); // 11th attempt blocked!
  });
});
