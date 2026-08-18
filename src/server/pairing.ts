import crypto from 'crypto';

export const PAIR_COOKIE = 'bigcode_pair';

interface PairCode {
  expiresAt: number;
}

interface PairSession {
  expiresAt: number;
}

const CODE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export class PairingDesk {
  private codes = new Map<string, PairCode>();
  private sessions = new Map<string, PairSession>();

  issueSession(): string {
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, { expiresAt: Date.now() + SESSION_TTL_MS });
    return token;
  }

  issueCode(): { code: string; expiresIn: number } {
    this.gc();
    const code = crypto.randomBytes(5).toString('hex');
    this.codes.set(code, { expiresAt: Date.now() + CODE_TTL_MS });
    return { code, expiresIn: Math.floor(CODE_TTL_MS / 1000) };
  }

  consumeCode(code: string): string | null {
    if (!code) return null;
    const row = this.codes.get(code);
    this.codes.delete(code);
    if (!row || row.expiresAt < Date.now()) return null;
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, { expiresAt: Date.now() + SESSION_TTL_MS });
    return token;
  }

  isSessionValid(token: string): boolean {
    if (!token) return false;
    const row = this.sessions.get(token);
    if (!row) return false;
    if (row.expiresAt < Date.now()) {
      this.sessions.delete(token);
      return false;
    }
    return true;
  }

  revokeSession(token: string): void {
    this.sessions.delete(token);
  }

  private gc(): void {
    const now = Date.now();
    for (const [k, v] of this.codes) {
      if (v.expiresAt < now) this.codes.delete(k);
    }
    for (const [k, v] of this.sessions) {
      if (v.expiresAt < now) this.sessions.delete(k);
    }
  }
}

export function pairCookieHeader(token: string): string {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${PAIR_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export const pairing = new PairingDesk();
