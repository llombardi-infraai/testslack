export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8787';

export type AuthUser = { id: string; email: string; displayName: string; createdAt: string };

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('sr_token');
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (!token) localStorage.removeItem('sr_token');
  else localStorage.setItem('sr_token', token);
}

export async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...opts,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(opts.headers ?? {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
  return res.json();
}
