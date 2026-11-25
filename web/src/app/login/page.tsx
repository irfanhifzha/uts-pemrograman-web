'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error?.message ?? 'Gagal masuk');
        return;
      }
      const params = new URLSearchParams(window.location.search);
      window.location.href = params.get('next') ?? '/dashboard';
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold text-brand-700">Rekam Pilah</h1>
          <p className="mt-1 text-slate-600">Bank sampah digital RW 07</p>
        </div>

        <form onSubmit={submit} className="card space-y-4">
          <h2 className="text-xl font-bold">Masuk</h2>

          {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="password">
              Kata sandi
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Memproses...' : 'Masuk'}
          </button>

          <p className="text-center text-slate-600">
            Belum punya akun?{' '}
            <a href="/register" className="font-semibold text-brand-700 underline">
              Daftar
            </a>
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          <a href="/publik" className="underline">
            Lihat ringkasan RW
          </a>
        </p>
      </div>
    </main>
  );
}
