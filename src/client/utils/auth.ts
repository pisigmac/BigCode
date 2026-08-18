const getAuthToken = (): string => {
  return (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';
};

export function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('X-ACT-Token', token);
  }
  return fetch(input, {
    credentials: 'same-origin',
    ...init,
    headers,
  });
}

export async function bootstrapSession(): Promise<void> {
  try {
    const token = getAuthToken();
    const url = token ? `/api/session/bootstrap?token=${encodeURIComponent(token)}` : '/api/session/bootstrap';
    await authFetch(url);
  } catch {
    // server may already have set a localhost cookie
  }
}
