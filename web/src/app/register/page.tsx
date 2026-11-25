'use client';

import { useState } from 'react';

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    rt: '',
    rw: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const detail = body?.error?.details?.[0]?.message;
        setError(detail ?? body?.error?.message ?? 'Gagal mendaftar');
        return;
      }
      window.location.href = '/dashboard';
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="card w-full max-w-lg space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-700">Daftar Anggota</h1>
          <p className="text-slate-600">Nomor anggota dibuat otomatis setelah mendaftar.</p>
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

        <div>
          <label className="label">Nama lengkap</label>
          <input className="input" value={form.name} onChange={update('name')} required />
        </div>

        <div>
          <label className="label">Email</label>
          <input type="email" className="input" value={form.email} onChange={update('email')} required />
        </div>

        <div>
          <label className="label">Kata sandi (min. 8 karakter, huruf & angka)</label>
          <input
            type="password"
            className="input"
            value={form.password}
            onChange={update('password')}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Telepon</label>
            <input className="input" value={form.phone} onChange={update('phone')} placeholder="08..." />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">RT</label>
              <input className="input" value={form.rt} onChange={update('rt')} placeholder="03" />
            </div>
            <div>
              <label className="label">RW</label>
              <input className="input" value={form.rw} onChange={update('rw')} placeholder="07" />
            </div>
          </div>
        </div>

        <div>
          <label className="label">Alamat</label>
          <input className="input" value={form.address} onChange={update('address')} />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Memproses...' : 'Daftar'}
        </button>

        <p className="text-center text-slate-600">
          Sudah punya akun?{' '}
          <a href="/login" className="font-semibold text-brand-700 underline">
            Masuk
          </a>
        </p>
      </form>
    </main>
  );
}
