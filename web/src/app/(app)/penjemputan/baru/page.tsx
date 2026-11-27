'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_ACTIVE_PICKUPS } from '@rekampilah/shared';
import { api, ApiClientError } from '@/lib/api';
import { Button } from '@/components/ui';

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
  const [role, setRole] = useState<string | null>(null);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get<{ data: { role?: string; address?: string; rt?: string; rw?: string } }>('/auth/me')
      .then((body) => {
        setRole(body?.data?.role ?? null);
        if (body?.data?.address) {
          setForm((prev) => ({
            ...prev,
            address: `${body.data.address}${body.data.rt ? `, RT ${body.data.rt}` : ''}${body.data.rw ? ` RW ${body.data.rw}` : ''}`,
          }));
        }

        // Batas pengajuan hanya berlaku untuk nasabah; staf melihat semua penjemputan.
        if (body?.data?.role === 'NASABAH') {
          api
            .get<{ data: { status: string }[] }>('/pickups?limit=50')
            .then((list) => {
              const count = (list.data ?? []).filter(
                (row) => row.status === 'PENDING' || row.status === 'APPROVED',
              ).length;
              setActiveCount(count);
            })
            .catch(() => undefined);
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

      await api.post('/pickups', payload);
      router.push('/penjemputan');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Gagal mengajukan penjemputan');
      }
    } finally {
      setLoading(false);
    }
  }

  const limitReached = activeCount !== null && activeCount >= MAX_ACTIVE_PICKUPS;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Ajukan Penjemputan</h1>

      {role === 'NASABAH' && activeCount !== null && (
        <div
          className={`rounded-xl p-4 ${limitReached ? 'bg-amber-50 text-amber-900' : 'bg-slate-100 text-slate-700'}`}
        >
          <p className="font-semibold">
            Pengajuan aktif Anda: {activeCount} dari maksimal {MAX_ACTIVE_PICKUPS} penjemputan.
          </p>
          {limitReached && (
            <p className="mt-1 text-sm">
              Batas maksimal 3 pengajuan aktif tercapai. Selesaikan atau batalkan pengajuan sebelumnya terlebih dahulu.
            </p>
          )}
        </div>
      )}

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

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Mengirim...' : 'Ajukan Penjemputan'}
        </Button>

        <p className="text-sm text-slate-500">
          Saldo tidak berubah sampai petugas menimbang dan menyelesaikan penjemputan.
        </p>
      </form>
    </div>
  );
}
