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

  it('should extract non-blocking async workspace state via getWorkspaceStateAsync', async () => {
    const cwd = process.cwd();
    const state = await ContextWatcher.getWorkspaceStateAsync(cwd);

    expect(state).toBeDefined();
    expect(state.cwd).toBe(cwd);
    expect(Array.isArray(state.files)).toBe(true);
    expect(state.files.length).toBeGreaterThan(0);
    expect(typeof state.gitStatus).toBe('string');
    expect(typeof state.gitDiff).toBe('string');
    expect(typeof state.timestamp).toBe('string');
  });

  it('should cache async results and return fast response on subsequent calls', async () => {
    const cwd = process.cwd();
    const start1 = Date.now();
    const state1 = await ContextWatcher.getWorkspaceStateAsync(cwd);
    const time1 = Date.now() - start1;

    const start2 = Date.now();
    const state2 = await ContextWatcher.getWorkspaceStateAsync(cwd);
    const time2 = Date.now() - start2;

    expect(state2.cwd).toBe(state1.cwd);
    expect(time2).toBeLessThanOrEqual(time1 + 5);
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
  });

  it('should handle non-existent directory gracefully', () => {
    const fakeDir = path.join(process.cwd(), 'non-existent-folder-12345');
    const state = ContextWatcher.getWorkspaceState(fakeDir);
    expect(state).toBeDefined();
    expect(state.cwd).toBe(process.cwd());
  });
});
