import { describe, it, expect, afterEach } from 'vitest';
import { PtyManager } from '../src/server/ptyManager.js';

describe('PtyManager', () => {
  const manager = new PtyManager();
  let createdId: string | null = null;

  afterEach(() => {
    if (createdId) {
      try {
        manager.killSession(createdId);
      } catch (e) {
        // ignore
      }
      createdId = null;
    }
  });

  it('should spawn shell and register session correctly', () => {
    createdId = 'test-session-1';
    const session = manager.createSession(createdId, 'agy', process.cwd());
    expect(session).toBeDefined();
    expect(session.id).toBe(createdId);
    expect(session.agent).toBe('agy');
    expect(session.shell).toBeDefined();
  });

  it('should retrieve an active session', () => {
    createdId = 'test-session-2';
    manager.createSession(createdId, 'claude', process.cwd());
    const retrieved = manager.getSession(createdId);
    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(createdId);
    expect(retrieved?.agent).toBe('claude');
  });

  it('should resize a session without error', () => {
    createdId = 'test-session-3';
    const session = manager.createSession(createdId, 'bash', process.cwd());
    
    // Attempt resize and verify it doesn't throw
    expect(() => {
      manager.resize(createdId, 100, 30);
    }).not.toThrow();
  });

  it('should close/kill a session and remove it from registry', () => {
    createdId = 'test-session-4';
    manager.createSession(createdId, 'agy', process.cwd());
    expect(manager.getSession(createdId)).toBeDefined();
    
    manager.killSession(createdId);
    expect(manager.getSession(createdId)).toBeUndefined();
    createdId = null; // Already killed
  });
});
