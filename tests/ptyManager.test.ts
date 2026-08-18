import { describe, it, expect, afterEach } from 'vitest';
import { PtyManager } from '../src/server/ptyManager.js';

describe('PtyManager', () => {
  const manager = new PtyManager();
  const activeSessionIds = new Set<string>();

  afterEach(() => {
    for (const id of activeSessionIds) {
      try {
        manager.killSession(id);
      } catch (e) {
        // ignore
      }
    }
    activeSessionIds.clear();
  });

  it('should spawn shell and register session correctly', () => {
    const id = 'test-session-1';
    activeSessionIds.add(id);

    const session = manager.createSession(id, 'antigravity', process.cwd());
    expect(session).toBeDefined();
    expect(session.id).toBe(id);
    expect(session.agent).toBe('antigravity');
    expect(session.shell).toBeDefined();
  });

  it('should retrieve an active session', () => {
    const id = 'test-session-2';
    activeSessionIds.add(id);

    manager.createSession(id, 'claude', process.cwd());
    const retrieved = manager.getSession(id);
    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(id);
    expect(retrieved?.agent).toBe('claude');
  });

  it('should resize a session without error', () => {
    const id = 'test-session-3';
    activeSessionIds.add(id);

    manager.createSession(id, 'bash', process.cwd());
    expect(() => {
      manager.resize(id, 100, 30);
    }).not.toThrow();
  });

  it('should close/kill a session and remove it from registry', () => {
    const id = 'test-session-4';
    activeSessionIds.add(id);

    manager.createSession(id, 'antigravity', process.cwd());
    expect(manager.getSession(id)).toBeDefined();

    manager.killSession(id);
    expect(manager.getSession(id)).toBeUndefined();
  });

  it('should replace session on duplicate ID and kill the old process', async () => {
    const id = 'dup-session';
    activeSessionIds.add(id);

    let oldExited = false;
    const session1 = manager.createSession(id, 'bash', process.cwd());
    session1.shell.onExit(() => {
      oldExited = true;
    });

    const session2 = manager.createSession(id, 'bash', process.cwd());
    expect(session2).toBeDefined();
    expect(session2.shell).not.toBe(session1.shell);
    expect(manager.getSession(id)).toBe(session2);

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(oldExited).toBe(true);
    expect(manager.getSession(id)).toBe(session2);
  });

  it('should handle onExit cleanup and notify optional callback when process exits', async () => {
    const id = 'exit-session';
    activeSessionIds.add(id);

    let callbackCalled = false;
    let exitStatus: { exitCode: number; signal?: number } | null = null;

    const session = manager.createSession(id, 'bash', process.cwd(), (status) => {
      callbackCalled = true;
      exitStatus = status;
    });

    expect(manager.getSession(id)).toBe(session);

    session.shell.kill();

    await new Promise((resolve) => {
      const check = setInterval(() => {
        if (callbackCalled) {
          clearInterval(check);
          resolve(null);
        }
      }, 10);
      setTimeout(() => {
        clearInterval(check);
        resolve(null);
      }, 1000);
    });

    expect(callbackCalled).toBe(true);
    expect(exitStatus).toBeDefined();
    expect(manager.getSession(id)).toBeUndefined();
  });
});
