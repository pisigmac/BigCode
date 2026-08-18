import { describe, it, expect } from 'vitest';
import { redactSecrets, buildAuditLine } from '../src/server/logger.js';
import { Database } from '../src/server/database.js';

describe('audit logger', () => {
  it('redacts bearer tokens, github pats, and passwords', () => {
    const raw = 'Authorization: Bearer abcdefghijklmnop password=hunter2 ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456 token=secret123';
    const out = redactSecrets(raw);
    expect(out).not.toContain('abcdefghijklmnop');
    expect(out).not.toContain('hunter2');
    expect(out).not.toContain('ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456');
    expect(out).not.toContain('secret123');
    expect(out).toContain('***');
  });

  it('writes redacted JSONL fields', () => {
    const line = buildAuditLine({
      timestamp: '2026-08-15T00:00:00.000Z',
      kind: 'COMMAND_EXEC',
      command: 'mysql -p hunter2',
      details: 'Bearer supersecret',
    });
    expect(line).not.toContain('supersecret');
    expect(JSON.parse(line).kind).toBe('COMMAND_EXEC');
  });

  it('stores queryable audit rows', async () => {
    const db = new Database(':memory:');
    await db.init();
    await db.logEvent('COMMAND_EXEC', 'ls', { kind: 'COMMAND_EXEC', command: 'ls' });
    await db.logEvent('HANDOFF', 'pane-1 -> pane-2', { kind: 'HANDOFF' });
    const logs = await db.queryAudit({});
    expect(logs.length).toBe(2);
    const stats = await db.auditStats();
    expect(stats.total).toBe(2);
    expect(stats.byKind.COMMAND_EXEC).toBe(1);
    await db.close();
  });
});
