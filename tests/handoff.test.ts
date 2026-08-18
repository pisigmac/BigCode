import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, formatHandoffPayload, AUTH_TOKEN } from '../src/server/index.js';

describe('Session Handoff Pipeline', () => {
  let app: Hono;
  let ptyManager: PtyManager;
  const activeSessionIds = new Set<string>();

  beforeEach(() => {
    ptyManager = new PtyManager();
    app = createApp(ptyManager);
  });

  afterEach(() => {
    for (const id of activeSessionIds) {
      try {
        ptyManager.killSession(id);
      } catch (e) {
        // ignore
      }
    }
    activeSessionIds.clear();
  });

  describe('formatHandoffPayload', () => {
    it('should format context payload string correctly with provided arguments', () => {
      const payload = formatHandoffPayload('/workspace/bigcode', 'uncommitted auth.ts', 'validation failed');
      expect(payload).toContain('[Handoff Context]:');
      expect(payload).toContain('Active CWD: /workspace/bigcode');
      expect(payload).toContain('Uncommitted changes: uncommitted auth.ts');
      expect(payload).toContain('Errors captured: validation failed');
    });

    it('should default missing or non-string fields to empty strings', () => {
      const payload = formatHandoffPayload(undefined, 123 as any, null as any);
      expect(payload).toContain('Active CWD: \n');
      expect(payload).toContain('Uncommitted changes: \n');
      expect(payload).toContain('Errors captured: \n');
    });
  });

  describe('PtyManager Context Injection', () => {
    it('should directly inject formatted context payload into PtyManager session shell', () => {
      const sessionId = 'target-pty-session';
      activeSessionIds.add(sessionId);

      const session = ptyManager.createSession(sessionId, 'claude', process.cwd());
      let writtenData = '';
      const origWrite = session.shell.write.bind(session.shell);
      session.shell.write = (data: string) => {
        writtenData += data;
        return origWrite(data);
      };

      const payload = formatHandoffPayload('/test/cwd', 'modified bar.ts', 'Syntax error');
      session.shell.write(payload);

      expect(writtenData).toContain('[Handoff Context]:');
      expect(writtenData).toContain('Active CWD: /test/cwd');
      expect(writtenData).toContain('Uncommitted changes: modified bar.ts');
      expect(writtenData).toContain('Errors captured: Syntax error');
    });
  });

  describe('POST /api/handoff Route Handler', () => {
    it('should return 400 Bad Request when targetId is missing', async () => {
      const res = await app.request('/api/handoff', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({ cwd: '/test/cwd' }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error).toBe('targetId is required');
    });

    it('should return 400 Bad Request when targetId is not a string', async () => {
      const res = await app.request('/api/handoff', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({ targetId: 12345 }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error).toBe('targetId is required');
    });

    it('should return 404 if target session does not exist', async () => {
      const res = await app.request('/api/handoff', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({ targetId: 'non-existent' }),
      });

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error).toBe('Session not found');
    });

    it('should write context payload to target PTY session shell and return 200', async () => {
      const sessionId = 'target-pane';
      activeSessionIds.add(sessionId);

      const session = ptyManager.createSession(sessionId, 'claude', process.cwd());

      let writtenData = '';
      const origWrite = session.shell.write.bind(session.shell);
      session.shell.write = (data: string) => {
        writtenData += data;
        return origWrite(data);
      };

      const res = await app.request('/api/handoff', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({
          targetId: sessionId,
          cwd: '/test/cwd',
          gitDiff: 'modified foo.ts',
          lastError: 'Syntax error at line 12',
        }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(writtenData).toContain('[Handoff Context]:');
      expect(writtenData).toContain('Active CWD: /test/cwd');
      expect(writtenData).toContain('Uncommitted changes: modified foo.ts');
      expect(writtenData).toContain('Errors captured: Syntax error at line 12');
    });
  });
});
