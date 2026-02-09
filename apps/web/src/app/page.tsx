import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-4">
        <h1 className="text-2xl font-semibold">Slack Replica (MVP)</h1>
        <p className="text-sm text-neutral-600">
          A minimal Slack-like app: channels, realtime messages, threads (basic), reactions (basic).
        </p>
        <div className="flex gap-3">
          <Link className="px-4 py-2 rounded bg-black text-white" href="/login">
            Login
          </Link>
          <Link className="px-4 py-2 rounded border" href="/register">
            Register
          </Link>
          <Link className="px-4 py-2 rounded border" href="/app">
            Open App
          </Link>
        </div>
      </div>
    </main>
  );
}
