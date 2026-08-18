export type AuditKind =
  | 'COMMAND_EXEC'
  | 'COMMAND_INTERCEPT'
  | 'COMMAND_AUTHORIZE'
  | 'COMMAND_DENY'
  | 'HANDOFF'
  | 'PIN_CREATED'
  | 'PIN_DELETED'
  | 'SSO_LOGIN'
  | 'SSO_LOGOUT'
  | 'SESSION_START'
  | 'AUTOPILOT_TRIGGER'
  | 'SYSTEM';

export interface AuditEntry {
  timestamp: string;
  kind: string;
  userId?: string;
  userLogin?: string;
  sessionId?: string;
  agent?: string;
  command?: string;
  details: string;
}

const SECRET_PATTERNS: RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._\-+=/]+/gi,
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bsk-[A-Za-z0-9]{16,}/g,
  /\bAKIA[0-9A-Z]{16}/g,
  /\b(password|passwd|pwd|token|secret|api[_-]?key)\s*[=:]\s*\S+/gi,
  /[?&]token=[^&\s]+/gi,
  /\s-p\s+\S+/g,
  /\bAuthorization:\s*\S+/gi,
];

export function redactSecrets(input: string): string {
  if (!input) return '';
  let out = input;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, (match) => {
      const lower = match.toLowerCase();
      if (lower.includes('password') || lower.includes('passwd') || lower.includes('pwd')) {
        return match.split(/[=:]/)[0] + '=***';
      }
      if (lower.startsWith('bearer ')) return 'Bearer ***';
      if (lower.includes('token=')) return match.replace(/token=[^&\s]+/i, 'token=***');
      if (/\s-p\s+/i.test(match)) return ' -p ***';
      return '***';
    });
  }
  return out;
}

export function buildAuditLine(entry: AuditEntry): string {
  return JSON.stringify({
    timestamp: entry.timestamp || new Date().toISOString(),
    kind: entry.kind,
    user_id: entry.userId || null,
    user_login: entry.userLogin || null,
    session_id: entry.sessionId || null,
    agent: entry.agent || null,
    command: entry.command ? redactSecrets(entry.command) : null,
    details: redactSecrets(entry.details || ''),
  });
}
