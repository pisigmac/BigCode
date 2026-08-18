import crypto from 'crypto';
import { Database, SsoUserRecord } from './database.js';

export interface GitHubOAuthConfig {
  clientId: string;
  clientSecret?: string;
  fetchFn?: typeof fetch;
}

export interface DeviceStart {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete?: string;
  interval: number;
  expiresIn: number;
}

export interface PollResult {
  status: 'pending' | 'slow_down' | 'ready' | 'expired' | 'denied' | 'error';
  sessionToken?: string;
  user?: SsoUserRecord;
  error?: string;
}

const GH_DEVICE = 'https://github.com/login/device/code';
const GH_TOKEN = 'https://github.com/login/oauth/access_token';
const GH_AUTHORIZE = 'https://github.com/login/oauth/authorize';
const GH_USER = 'https://api.github.com/user';
const GH_EMAILS = 'https://api.github.com/user/emails';
const SCOPE = 'read:user user:email';

export function isSsoConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_ID.trim());
}

export function readSsoConfig(env: NodeJS.ProcessEnv = process.env): GitHubOAuthConfig | null {
  const clientId = (env.GITHUB_CLIENT_ID || '').trim();
  if (!clientId) return null;
  return {
    clientId,
    clientSecret: (env.GITHUB_CLIENT_SECRET || '').trim() || undefined,
  };
}

export class SsoService {
  private pendingStates = new Map<string, number>();

  constructor(
    private db: Database,
    private config: GitHubOAuthConfig | null
  ) {}

  isEnabled(): boolean {
    return Boolean(this.config?.clientId);
  }

  private fetcher(): typeof fetch {
    return this.config?.fetchFn || fetch;
  }

  async startDevice(): Promise<DeviceStart> {
    if (!this.config) throw new Error('GitHub SSO is not configured (set GITHUB_CLIENT_ID)');
    const body = new URLSearchParams({
      client_id: this.config.clientId,
      scope: SCOPE,
    });
    const res = await this.fetcher()(GH_DEVICE, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = (await res.json()) as any;
    if (!data.device_code || !data.user_code) {
      throw new Error(data.error_description || data.error || 'GitHub device start failed');
    }
    return {
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUri: data.verification_uri || 'https://github.com/login/device',
      verificationUriComplete: data.verification_uri_complete,
      interval: Number(data.interval) || 5,
      expiresIn: Number(data.expires_in) || 900,
    };
  }

  async pollDevice(deviceCode: string): Promise<PollResult> {
    if (!this.config) return { status: 'error', error: 'SSO not configured' };
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      device_code: deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    });
    if (this.config.clientSecret) params.set('client_secret', this.config.clientSecret);

    const res = await this.fetcher()(GH_TOKEN, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    const data = (await res.json()) as any;

    if (data.error === 'authorization_pending') return { status: 'pending' };
    if (data.error === 'slow_down') return { status: 'slow_down' };
    if (data.error === 'expired_token') return { status: 'expired' };
    if (data.error === 'access_denied') return { status: 'denied' };
    if (!data.access_token) {
      return { status: 'error', error: data.error_description || data.error || 'token exchange failed' };
    }

    const user = await this.fetchGithubUser(data.access_token);
    const sessionToken = await this.persistSession(user);
    return { status: 'ready', sessionToken, user };
  }

  createAuthorizeUrl(redirectUri: string): { url: string; state: string } {
    if (!this.config) throw new Error('GitHub SSO is not configured');
    const state = crypto.randomBytes(16).toString('hex');
    this.pendingStates.set(state, Date.now() + 10 * 60 * 1000);
    const url = `${GH_AUTHORIZE}?${new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: redirectUri,
      scope: SCOPE,
      state,
    }).toString()}`;
    return { url, state };
  }

  consumeState(state: string): boolean {
    const exp = this.pendingStates.get(state);
    this.pendingStates.delete(state);
    return Boolean(exp && exp > Date.now());
  }

  async exchangeCode(code: string, redirectUri: string): Promise<{ sessionToken: string; user: SsoUserRecord }> {
    if (!this.config) throw new Error('GitHub SSO is not configured');
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      code,
      redirect_uri: redirectUri,
    });
    if (this.config.clientSecret) params.set('client_secret', this.config.clientSecret);

    const res = await this.fetcher()(GH_TOKEN, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    const data = (await res.json()) as any;
    if (!data.access_token) {
      throw new Error(data.error_description || data.error || 'code exchange failed');
    }
    const user = await this.fetchGithubUser(data.access_token);
    const sessionToken = await this.persistSession(user);
    return { sessionToken, user };
  }

  async getUser(sessionToken: string): Promise<SsoUserRecord | null> {
    return this.db.getSsoSession(sessionToken);
  }

  async logout(sessionToken: string): Promise<void> {
    await this.db.deleteSsoSession(sessionToken);
  }

  private async persistSession(user: SsoUserRecord): Promise<string> {
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await this.db.createSsoSession(token, user, expiresAt);
    return token;
  }

  private async fetchGithubUser(accessToken: string): Promise<SsoUserRecord> {
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'BigCode',
    };
    const userRes = await this.fetcher()(GH_USER, { headers });
    if (!userRes.ok) throw new Error(`GitHub user lookup failed (${userRes.status})`);
    const user = (await userRes.json()) as any;

    let email = typeof user.email === 'string' ? user.email : '';
    if (!email) {
      try {
        const emailRes = await this.fetcher()(GH_EMAILS, { headers });
        if (emailRes.ok) {
          const emails = (await emailRes.json()) as Array<{ email: string; primary?: boolean; verified?: boolean }>;
          const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified) || emails[0];
          email = primary?.email || '';
        }
      } catch {
        // optional
      }
    }

    return {
      id: String(user.id),
      login: user.login || '',
      name: user.name || user.login || '',
      email,
      avatarUrl: user.avatar_url || '',
      provider: 'github',
    };
  }
}

export const SSO_COOKIE = 'bigcode_sso';

export function parseCookie(header: string | undefined, name: string): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

export function ssoCookieHeader(token: string, maxAgeSec = 7 * 24 * 60 * 60): string {
  return `${SSO_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

export function clearSsoCookieHeader(): string {
  return `${SSO_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
