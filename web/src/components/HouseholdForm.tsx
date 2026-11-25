'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function HouseholdForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    headName: '',
    memberCount: '1',
    address: '',
    rt: '',
    rw: '07',
    kelurahan: 'Cipamokalan',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/households', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, memberCount: Number(form.memberCount) }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error?.message ?? 'Gagal menyimpan rumah');
        return;
      }
      setForm({ headName: '', memberCount: '1', address: '', rt: '', rw: '07', kelurahan: 'Cipamokalan' });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <h2 className="text-xl font-bold">Tambah rumah</h2>
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label">Nama kepala keluarga</label>
          <input className="input" value={form.headName} onChange={(e) => setForm({ ...form, headName: e.target.value })} required />
        </div>
        <div>
          <label className="label">Jumlah anggota</label>
          <input className="input" inputMode="numeric" value={form.memberCount} onChange={(e) => setForm({ ...form, memberCount: e.target.value })} required />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Alamat</label>
          <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
        </div>
        <div>
          <label className="label">RT</label>
          <input className="input" value={form.rt} onChange={(e) => setForm({ ...form, rt: e.target.value })} placeholder="03" required />
        </div>
        <div>
          <label className="label">RW</label>
          <input className="input" value={form.rw} onChange={(e) => setForm({ ...form, rw: e.target.value })} required />
        </div>
      </div>

      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? 'Menyimpan...' : 'Simpan Rumah'}
      </button>
    </form>
  );
}
