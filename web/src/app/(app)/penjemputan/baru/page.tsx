'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const today = new Date().toISOString().slice(0, 10);

export default function PenjemputanBaruPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    requestedDate: today,
    timeWindow: 'PAGI',
    address: '',
    note: '',
    estimatedWeightKg: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/v1/auth/me', { credentials: 'include' })
      .then((res) => res.json())
      .then((body) => {
        if (body?.data?.address) {
          setForm((prev) => ({
            ...prev,
            address: `${body.data.address}${body.data.rt ? `, RT ${body.data.rt}` : ''}${body.data.rw ? ` RW ${body.data.rw}` : ''}`,
          }));
        }
      })
      .catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        requestedDate: form.requestedDate,
        timeWindow: form.timeWindow,
        address: form.address,
        note: form.note,
      };
      if (form.estimatedWeightKg) {
        payload.estimatedWeightKg = Number(form.estimatedWeightKg.replace(',', '.'));
      }

      const res = await fetch('/api/v1/pickups', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? 'Gagal mengajukan penjemputan');
        return;
      }
      router.push('/penjemputan');
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Ajukan Penjemputan</h1>

      {error && <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}

      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label">Tanggal penjemputan</label>
          <input
            type="date"
            className="input"
            min={today}
            value={form.requestedDate}
            onChange={(e) => setForm({ ...form, requestedDate: e.target.value })}
            required
          />
        </div>

        <div>
          <label className="label">Waktu</label>
          <select
            className="input"
            value={form.timeWindow}
            onChange={(e) => setForm({ ...form, timeWindow: e.target.value })}
          >
            <option value="PAGI">Pagi (07.00–10.00)</option>
            <option value="SIANG">Siang (10.00–14.00)</option>
            <option value="SORE">Sore (15.00–17.00)</option>
          </select>
        </div>

        <div>
          <label className="label">Alamat</label>
          <textarea
            className="input min-h-[80px]"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            required
          />
        </div>

        <div>
          <label className="label">Catatan (opsional)</label>
          <input
            className="input"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Contoh: sampah di teras, pagar hijau"
          />
        </div>

        <div>
          <label className="label">Perkiraan berat (kg, opsional)</label>
          <input
            className="input"
            inputMode="decimal"
            value={form.estimatedWeightKg}
            onChange={(e) => setForm({ ...form, estimatedWeightKg: e.target.value })}
            placeholder="3"
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Mengirim...' : 'Ajukan Penjemputan'}
        </button>

        <p className="text-sm text-slate-500">
          Saldo tidak berubah sampai petugas menimbang dan menyelesaikan penjemputan.
        </p>
      </form>
    </div>
  );
}
