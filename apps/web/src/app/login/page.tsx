'use client';

import { useState } from 'react';
import { api, setToken } from '@/lib/api';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form
        className="max-w-sm w-full space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setLoading(true);
          try {
            const out = await api<{ token: string }>(`/auth/login`, {
              method: 'POST',
              body: JSON.stringify({ email, password }),
            });
            setToken(out.token);
            router.push('/app');
          } catch (e: any) {
            setError(e?.message ?? 'Login failed');
          } finally {
            setLoading(false);
          }
        }}
      >
        <h1 className="text-xl font-semibold">Login</h1>
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? <div className="text-sm text-red-600">{error}</div> : null}
        <button
          disabled={loading}
          className="w-full rounded bg-black text-white px-3 py-2 disabled:opacity-60"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
        <a className="text-sm underline" href="/register">
          Need an account?
        </a>
      </form>
    </main>
  );
}
