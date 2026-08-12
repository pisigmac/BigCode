import { describe, it, expect, beforeEach } from 'vitest';
import { ContextWatcher } from '../src/server/contextWatcher.js';
import path from 'path';

describe('ContextWatcher', () => {
  beforeEach(() => {
    ContextWatcher.clearErrors();
  });

  it('should extract workspace state with cwd, files, gitStatus, and gitDiff', () => {
    const cwd = process.cwd();
    const state = ContextWatcher.getWorkspaceState(cwd);

    expect(state).toBeDefined();
    expect(state.cwd).toBe(cwd);
    expect(Array.isArray(state.files)).toBe(true);
    expect(state.files.length).toBeGreaterThan(0);
    expect(typeof state.gitStatus).toBe('string');
    expect(typeof state.gitDiff).toBe('string');
    expect(typeof state.timestamp).toBe('string');
  });

  it('should support instance method getWorkspaceState', () => {
    const watcher = new ContextWatcher();
    const state = watcher.getWorkspaceState(process.cwd());
    expect(state).toBeDefined();
    expect(state.cwd).toBe(process.cwd());
  });

  it('should record and retrieve error logs correctly', () => {
    ContextWatcher.recordError('Normal info log line');
    expect(ContextWatcher.getErrorLogs().length).toBe(0);

    ContextWatcher.recordError('Error: Connection timeout at server.ts:42');
    expect(ContextWatcher.getErrorLogs().length).toBe(1);
    expect(ContextWatcher.getErrorLogs()[0]).toContain('Connection timeout');

    const state = ContextWatcher.getWorkspaceState(process.cwd());
    expect(state.lastError).toContain('Connection timeout');
    expect(state.errorLogs).toHaveLength(1);
  });

  it('should handle non-existent directory gracefully', () => {
    const fakeDir = path.join(process.cwd(), 'non-existent-folder-12345');
    const state = ContextWatcher.getWorkspaceState(fakeDir);
    expect(state).toBeDefined();
    expect(state.cwd).toBe(process.cwd()); // fallback to process.cwd()
  });
});
