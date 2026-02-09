'use client';

import { useState } from 'react';
import { api, setToken } from '@/lib/api';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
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
            const out = await api<{ token: string }>(`/auth/register`, {
              method: 'POST',
              body: JSON.stringify({ email, password, displayName }),
            });
            setToken(out.token);
            router.push('/app');
          } catch (e: any) {
            setError(e?.message ?? 'Registration failed');
          } finally {
            setLoading(false);
          }
        }}
      >
        <h1 className="text-xl font-semibold">Register</h1>
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Password (min 8 chars)"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? <div className="text-sm text-red-600">{error}</div> : null}
        <button
          disabled={loading}
          className="w-full rounded bg-black text-white px-3 py-2 disabled:opacity-60"
        >
          {loading ? 'Creating…' : 'Create account'}
        </button>
        <a className="text-sm underline" href="/login">
          Already have an account?
        </a>
      </form>
    </main>
  );
}
