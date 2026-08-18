import React, { useEffect, useState } from 'react';
import { authFetch } from '../utils/auth.ts';

interface SsoUser {
  id: string;
  login: string;
  name: string;
  email: string;
  avatarUrl: string;
}

export const SsoBar: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [user, setUser] = useState<SsoUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState<{ userCode: string; verificationUri: string; deviceCode: string } | null>(null);
  const [error, setError] = useState('');

  const refresh = async () => {
    try {
      const [statusRes, meRes] = await Promise.all([authFetch('/api/sso/status'), authFetch('/api/sso/me')]);
      const status = await statusRes.json();
      const me = await meRes.json();
      setEnabled(Boolean(status.enabled));
      setUser(me.user || null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!device) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const res = await authFetch('/api/sso/github/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceCode: device.deviceCode }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (data.status === 'ready') {
          setDevice(null);
          setUser(data.user || null);
          clearInterval(timer);
        } else if (data.status === 'expired' || data.status === 'denied' || data.status === 'error') {
          setError(data.error || data.status);
          setDevice(null);
          clearInterval(timer);
        }
      } catch {
        // keep polling
      }
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [device]);

  const startDevice = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await authFetch('/api/sso/github/start', { method: 'POST' });
      const data = await res.json();
      if (!data.success) {
        setError(data.error || 'SSO start failed');
        return;
      }
      setDevice({
        userCode: data.userCode,
        verificationUri: data.verificationUri,
        deviceCode: data.deviceCode,
      });
    } catch (e: any) {
      setError(e?.message || 'SSO start failed');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await authFetch('/api/sso/logout', { method: 'POST' });
    setUser(null);
    setDevice(null);
  };

  if (!enabled && !user) {
    return (
      <span style={{ fontSize: '11px', color: '#8b949e' }} title="Set GITHUB_CLIENT_ID to enable GitHub SSO">
        Local
      </span>
    );
  }

  if (user) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" width={18} height={18} style={{ borderRadius: '50%' }} />
        ) : null}
        <span style={{ fontSize: '12px', color: '#c9d1d9' }}>{user.login}</span>
        <button className="btn-action" onClick={logout} title="Sign out">
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      {device ? (
        <a
          href={device.verificationUri}
          target="_blank"
          rel="noreferrer"
          style={{ fontSize: '12px', color: '#58a6ff' }}
          title="Open GitHub and enter this code"
        >
          GitHub code: <strong>{device.userCode}</strong>
        </a>
      ) : (
        <>
          <button className="btn-action" onClick={startDevice} disabled={busy}>
            {busy ? 'Starting…' : 'Sign in with GitHub'}
          </button>
          <a className="btn-action" href="/api/sso/github/authorize" style={{ textDecoration: 'none' }}>
            Browser login
          </a>
        </>
      )}
      {error ? <span style={{ fontSize: '11px', color: '#f85149' }}>{error}</span> : null}
    </div>
  );
};
