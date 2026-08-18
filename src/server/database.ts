import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';
import { getBigCodeFilePath } from './paths.js';
import { AuditEntry, buildAuditLine, redactSecrets } from './logger.js';

export interface TimelineEvent {
  id: number;
  event_type: string;
  eventType: string;
  details: string;
  timestamp: string;
}

export interface PinRecord {
  id: string;
  title: string;
  type: string;
  category?: string;
  content: string;
  timestamp: string;
}

export interface SsoUserRecord {
  id: string;
  login: string;
  name: string;
  email: string;
  avatarUrl: string;
  provider: string;
}

export interface AuditLogRow {
  id: number;
  timestamp: string;
  kind: string;
  userId: string | null;
  userLogin: string | null;
  sessionId: string | null;
  agent: string | null;
  command: string | null;
  details: string;
}

export function logSiemAudit(eventType: string, details: any, extra: Partial<AuditEntry> = {}) {
  try {
    const auditFile = getBigCodeFilePath('.act-audit.jsonl');
    const detailsStr = typeof details === 'string' ? details : JSON.stringify(details ?? '');
    const line = buildAuditLine({
      timestamp: extra.timestamp || new Date().toISOString(),
      kind: extra.kind || eventType,
      userId: extra.userId,
      userLogin: extra.userLogin,
      sessionId: extra.sessionId,
      agent: extra.agent,
      command: extra.command,
      details: detailsStr,
    });
    fs.appendFileSync(auditFile, line + '\n', 'utf-8');
  } catch (e) {
    console.error('Failed to log SIEM audit event:', e);
  }
}

export class Database {
  private db: sqlite3.Database;
  private initPromise: Promise<void>;

  constructor(filePath: string = ':memory:') {
    this.db = new sqlite3.Database(filePath);
    this.initPromise = new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run(
          `CREATE TABLE IF NOT EXISTS timeline_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_type TEXT NOT NULL,
            details TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
          )`
        );
        this.db.run(
          `CREATE TABLE IF NOT EXISTS pins (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            type TEXT NOT NULL,
            category TEXT DEFAULT 'General',
            content TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
          )`
        );
        this.db.run(
          `CREATE TABLE IF NOT EXISTS sso_sessions (
            token TEXT PRIMARY KEY,
            user_json TEXT NOT NULL,
            expires_at INTEGER NOT NULL
          )`
        );
        this.db.run(
          `CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            kind TEXT NOT NULL,
            user_id TEXT,
            user_login TEXT,
            session_id TEXT,
            agent TEXT,
            command TEXT,
            details TEXT NOT NULL
          )`,
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    });
  }

  public async init(): Promise<void> {
    return this.initPromise;
  }

  public async logEvent(eventType: string, details: string, extra: Partial<AuditEntry> = {}): Promise<TimelineEvent> {
    await this.initPromise;
    const detailsSafe = redactSecrets(details);
    logSiemAudit(eventType, detailsSafe, extra);
    await this.insertAudit({
      timestamp: new Date().toISOString(),
      kind: extra.kind || eventType,
      userId: extra.userId,
      userLogin: extra.userLogin,
      sessionId: extra.sessionId,
      agent: extra.agent,
      command: extra.command,
      details: detailsSafe,
    });
    return new Promise((resolve, reject) => {
      const self = this;
      const sql = `INSERT INTO timeline_events (event_type, details) VALUES (?, ?)`;
      this.db.run(sql, [eventType, detailsSafe], function (this: sqlite3.RunResult, err: Error | null) {
        if (err) {
          return reject(err);
        }
        const lastID = this.lastID;
        self.db.get(
          `SELECT id, event_type, details, timestamp FROM timeline_events WHERE id = ?`,
          [lastID],
          (err2, row: any) => {
            if (err2 || !row) {
              return resolve({
                id: lastID,
                event_type: eventType,
                eventType: eventType,
                details,
                timestamp: new Date().toISOString(),
              });
            }
            resolve({
              id: row.id,
              event_type: row.event_type,
              eventType: row.event_type,
              details: row.details,
              timestamp: row.timestamp,
            });
          }
        );
      });
    });
  }

  public async getEvents(): Promise<TimelineEvent[]> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT id, event_type, details, timestamp FROM timeline_events ORDER BY id ASC`,
        (err, rows: any[]) => {
          if (err) return reject(err);
          const formatted = (rows || []).map((row) => ({
            id: row.id,
            event_type: row.event_type,
            eventType: row.event_type,
            details: row.details,
            timestamp: row.timestamp,
          }));
          resolve(formatted);
        }
      );
    });
  }

  public async createPin(pin: PinRecord): Promise<PinRecord> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const sql = `INSERT OR REPLACE INTO pins (id, title, type, content, timestamp) VALUES (?, ?, ?, ?, ?)`;
      this.db.run(sql, [pin.id, pin.title, pin.type, pin.content, pin.timestamp], (err) => {
        if (err) reject(err);
        else resolve(pin);
      });
    });
  }

  public async getPins(): Promise<PinRecord[]> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.all(`SELECT id, title, type, content, timestamp FROM pins ORDER BY timestamp DESC`, (err, rows: any[]) => {
        if (err) return reject(err);
        resolve(rows || []);
      });
    });
  }

  public async deletePin(id: string): Promise<boolean> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM pins WHERE id = ?`, [id], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  public async insertAudit(entry: AuditEntry): Promise<AuditLogRow> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const sql = `INSERT INTO audit_logs (timestamp, kind, user_id, user_login, session_id, agent, command, details)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
      const ts = entry.timestamp || new Date().toISOString();
      const details = redactSecrets(entry.details || '');
      const command = entry.command ? redactSecrets(entry.command) : null;
      const self = this;
      this.db.run(
        sql,
        [ts, entry.kind, entry.userId || null, entry.userLogin || null, entry.sessionId || null, entry.agent || null, command, details],
        function (this: sqlite3.RunResult, err: Error | null) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            timestamp: ts,
            kind: entry.kind,
            userId: entry.userId || null,
            userLogin: entry.userLogin || null,
            sessionId: entry.sessionId || null,
            agent: entry.agent || null,
            command,
            details,
          });
        }
      );
    });
  }

  public async queryAudit(opts: { kind?: string; limit?: number } = {}): Promise<AuditLogRow[]> {
    await this.initPromise;
    const limit = Math.min(Math.max(opts.limit || 200, 1), 1000);
    return new Promise((resolve, reject) => {
      const params: any[] = [];
      let sql = `SELECT id, timestamp, kind, user_id, user_login, session_id, agent, command, details FROM audit_logs`;
      if (opts.kind) {
        sql += ` WHERE kind = ?`;
        params.push(opts.kind);
      }
      sql += ` ORDER BY id DESC LIMIT ?`;
      params.push(limit);
      this.db.all(sql, params, (err, rows: any[]) => {
        if (err) return reject(err);
        resolve(
          (rows || []).map((row) => ({
            id: row.id,
            timestamp: row.timestamp,
            kind: row.kind,
            userId: row.user_id,
            userLogin: row.user_login,
            sessionId: row.session_id,
            agent: row.agent,
            command: row.command,
            details: row.details,
          }))
        );
      });
    });
  }

  public async auditStats(): Promise<{ total: number; byKind: Record<string, number> }> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT kind, COUNT(*) as count FROM audit_logs GROUP BY kind`,
        (err, rows: any[]) => {
          if (err) return reject(err);
          const byKind: Record<string, number> = {};
          let total = 0;
          for (const row of rows || []) {
            byKind[row.kind] = row.count;
            total += row.count;
          }
          resolve({ total, byKind });
        }
      );
    });
  }

  public async createSsoSession(token: string, user: SsoUserRecord, expiresAt: number): Promise<void> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT OR REPLACE INTO sso_sessions (token, user_json, expires_at) VALUES (?, ?, ?)`,
        [token, JSON.stringify(user), expiresAt],
        (err) => (err ? reject(err) : resolve())
      );
    });
  }

  public async getSsoSession(token: string): Promise<SsoUserRecord | null> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT user_json, expires_at FROM sso_sessions WHERE token = ?`,
        [token],
        (err, row: any) => {
          if (err) return reject(err);
          if (!row) return resolve(null);
          if (Number(row.expires_at) < Date.now()) {
            this.db.run(`DELETE FROM sso_sessions WHERE token = ?`, [token]);
            return resolve(null);
          }
          try {
            resolve(JSON.parse(row.user_json) as SsoUserRecord);
          } catch {
            resolve(null);
          }
        }
      );
    });
  }

  public async deleteSsoSession(token: string): Promise<void> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM sso_sessions WHERE token = ?`, [token], (err) =>
        err ? reject(err) : resolve()
      );
    });
  }

  public async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
