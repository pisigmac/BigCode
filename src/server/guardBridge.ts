import http from 'http';
import crypto from 'crypto';
import { CommandInterceptor } from './commandInterceptor.js';

export interface HoldRecord {
  sessionId: string;
  command: string;
  resolve: (allow: boolean) => void;
}

const HOLD_MS = 45_000;
const ALLOW_ONCE_MS = 3_000;

export class GuardBridge {
  private pending = new Map<string, HoldRecord>();
  private allowOnce = new Map<string, number>();
  public onHold: ((sessionId: string, holdId: string, command: string) => void) | null = null;
  public secret = crypto.randomBytes(16).toString('hex');
  public url = '';
  private server: http.Server | null = null;

  allowOnceKey(sessionId: string, command: string): string {
    return `${sessionId}::${command}`;
  }

  markAllowed(sessionId: string, command: string): void {
    this.allowOnce.set(this.allowOnceKey(sessionId, command), Date.now() + ALLOW_ONCE_MS);
  }

  async check(sessionId: string, command: string): Promise<boolean> {
    const trimmed = (command || '').trim();
    if (!trimmed) return true;

    const once = this.allowOnce.get(this.allowOnceKey(sessionId, trimmed));
    if (once && once > Date.now()) {
      this.allowOnce.delete(this.allowOnceKey(sessionId, trimmed));
      return true;
    }

    if (!CommandInterceptor.isDangerous(trimmed)) return true;

    const holdId = crypto.randomBytes(8).toString('hex');
    const allowed = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(holdId);
        resolve(false);
      }, HOLD_MS);
      this.pending.set(holdId, {
        sessionId,
        command: trimmed,
        resolve: (allow) => {
          clearTimeout(timer);
          resolve(allow);
        },
      });
      try {
        this.onHold?.(sessionId, holdId, trimmed);
      } catch {
        // UI notify is best-effort
      }
    });

    if (allowed) this.markAllowed(sessionId, trimmed);
    return allowed;
  }

  decide(holdId: string, allow: boolean): boolean {
    const row = this.pending.get(holdId);
    if (!row) return false;
    this.pending.delete(holdId);
    row.resolve(allow);
    return true;
  }

  start(): Promise<string> {
    if (this.server) return Promise.resolve(this.url);
    return new Promise((resolve, reject) => {
      this.server = http.createServer(async (req, res) => {
        if (req.method !== 'POST' || req.url !== '/check') {
          res.writeHead(404);
          res.end();
          return;
        }
        if (req.headers['x-guard-secret'] !== this.secret) {
          res.writeHead(401);
          res.end('{"allow":false}');
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', async () => {
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
            const allow = await this.check(String(body.sessionId || ''), String(body.command || ''));
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ allow }));
          } catch {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ allow: false }));
          }
        });
      });
      this.server.listen(0, '127.0.0.1', () => {
        const addr = this.server?.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        this.url = `http://127.0.0.1:${port}`;
        resolve(this.url);
      });
      this.server.on('error', reject);
    });
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve) => {
      if (!this.server) return resolve();
      this.server.close(() => resolve());
      this.server = null;
      this.url = '';
    });
  }
}

export const guardBridge = new GuardBridge();
