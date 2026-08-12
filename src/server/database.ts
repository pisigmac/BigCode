import sqlite3 from 'sqlite3';

export interface TimelineEvent {
  id: number;
  event_type: string;
  eventType: string;
  details: string;
  timestamp: string;
}

export class Database {
  private db: sqlite3.Database;
  private initPromise: Promise<void>;

  constructor(filePath: string = ':memory:') {
    this.db = new sqlite3.Database(filePath);
    this.initPromise = new Promise((resolve, reject) => {
      this.db.run(
        `CREATE TABLE IF NOT EXISTS timeline_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event_type TEXT NOT NULL,
          details TEXT NOT NULL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  public async init(): Promise<void> {
    return this.initPromise;
  }

  public async logEvent(eventType: string, details: string): Promise<TimelineEvent> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const self = this;
      const sql = `INSERT INTO timeline_events (event_type, details) VALUES (?, ?)`;
      this.db.run(sql, [eventType, details], function (this: sqlite3.RunResult, err: Error | null) {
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

  public async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
