'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  households: { id: string; headName: string; rt: string }[];
  defaultPeriod: string;
}

export function SortingForm({ households, defaultPeriod }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({
    householdId: '',
    period: defaultPeriod,
    isSorting: true,
    organicKg: '',
    inorganicKg: '',
    residueKg: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/sorting-records', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          householdId: form.householdId,
          period: form.period,
          isSorting: form.isSorting,
          organicKg: Number(form.organicKg.replace(',', '.') || 0),
          inorganicKg: Number(form.inorganicKg.replace(',', '.') || 0),
          residueKg: Number(form.residueKg.replace(',', '.') || 0),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? 'Gagal menyimpan catatan');
        return;
      }
      setSuccess(`Catatan ${body.data.period} tersimpan (${body.data.totalKg} kg).`);
      setForm({ ...form, organicKg: '', inorganicKg: '', residueKg: '' });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <h2 className="text-xl font-bold">Catat pemilahan bulanan</h2>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {success && <p className="text-sm text-green-700">{success}</p>}

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label">Rumah</label>
          <select
            className="input"
            value={form.householdId}
            onChange={(e) => setForm({ ...form, householdId: e.target.value })}
            required
          >
            <option value="">Pilih rumah</option>
            {households.map((row) => (
              <option key={row.id} value={row.id}>
                {row.headName} (RT {row.rt})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Periode</label>
          <input
            type="month"
            className="input"
            value={form.period}
            onChange={(e) => setForm({ ...form, period: e.target.value })}
            required
          />
        </div>
      </div>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          className="h-6 w-6"
          checked={form.isSorting}
          onChange={(e) => setForm({ ...form, isSorting: e.target.checked })}
        />
        <span className="font-semibold">Rumah ini sudah memilah</span>
      </label>

      <div className="grid gap-2 sm:grid-cols-3">
        <div>
          <label className="label">Organik (kg)</label>
          <input className="input" inputMode="decimal" value={form.organicKg} onChange={(e) => setForm({ ...form, organicKg: e.target.value })} placeholder="29,08" />
        </div>
        <div>
          <label className="label">Anorganik (kg)</label>
          <input className="input" inputMode="decimal" value={form.inorganicKg} onChange={(e) => setForm({ ...form, inorganicKg: e.target.value })} placeholder="25,56" />
        </div>
        <div>
          <label className="label">Residu (kg)</label>
          <input className="input" inputMode="decimal" value={form.residueKg} onChange={(e) => setForm({ ...form, residueKg: e.target.value })} placeholder="16,57" />
        </div>
      </div>

      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? 'Menyimpan...' : 'Simpan & Lanjut'}
      </button>
    </form>
  );
}
