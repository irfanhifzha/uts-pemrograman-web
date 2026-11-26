'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { Button, Input, WeightInput } from '@/components/ui';

interface Props {
  pickup: {
    id: string;
    status: string;
    requestedDate: string;
    nasabah: { id: string; name: string } | null;
  };
  role: 'ADMIN' | 'PETUGAS' | 'NASABAH';
  types: { id: string; name: string }[];
}

interface WeighItem {
  wasteTypeId: string;
  weightKg: string;
}

export function PickupActions({ pickup, role, types }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [completing, setCompleting] = useState(false);
  const [items, setItems] = useState<WeighItem[]>([{ wasteTypeId: '', weightKg: '' }]);
  const [note, setNote] = useState('');
  const [completedDeposit, setCompletedDeposit] = useState<{
    id: string;
    code: string;
    totalWeightKg: string;
    balanceAfterKg?: string;
  } | null>(null);

  async function call<T = unknown>(path: string, body?: unknown): Promise<T | null> {
    setBusy(true);
    setError('');
    try {
      const data = await api.post<T>(`/pickups/${pickup.id}/${path}`, body);
      router.refresh();
      return data;
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Aksi gagal');
      return null;
    } finally {
      setBusy(false);
    }
  }

  function updateItem(index: number, patch: Partial<WeighItem>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function submitComplete(event: React.FormEvent) {
    event.preventDefault();
    const payloadItems = items
      .filter((item) => item.wasteTypeId || item.weightKg)
      .map((item) => ({
        wasteTypeId: item.wasteTypeId,
        weightKg: Number(item.weightKg.replace(',', '.')),
      }));

    if (
      payloadItems.length === 0 ||
      payloadItems.some((item) => !item.wasteTypeId || !Number.isFinite(item.weightKg) || item.weightKg < 0.1)
    ) {
      setError('Isi jenis sampah dan berat minimal 0,1 kg');
      return;
    }

    if (new Set(payloadItems.map((i) => i.wasteTypeId)).size !== payloadItems.length) {
      setError('Jenis sampah tidak boleh duplikat');
      return;
    }

    const res = await call<{
      data: {
        deposit: { id: string; code: string; totalWeightKg: string; balanceAfterKg?: string };
      };
    }>('complete', { items: payloadItems, ...(note.trim() ? { note: note.trim() } : {}) });

    if (res?.data?.deposit) {
      setCompletedDeposit(res.data.deposit);
      setCompleting(false);
      setItems([{ wasteTypeId: '', weightKg: '' }]);
      setNote('');
    }
  }

  const staff = role === 'ADMIN' || role === 'PETUGAS';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {staff && pickup.status === 'PENDING' && (
          <>
            <Button
              disabled={busy}
              onClick={() => call('approve', { scheduledAt: `${pickup.requestedDate}T01:00:00.000Z` })}
            >
              Setujui
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => setRejecting((v) => !v)}>
              Tolak
            </Button>
          </>
        )}

        {staff && pickup.status === 'APPROVED' && (
          <Button disabled={busy} onClick={() => setCompleting((v) => !v)}>
            Selesaikan (timbang)
          </Button>
        )}

        {(role === 'NASABAH' || role === 'ADMIN') &&
          (pickup.status === 'PENDING' || pickup.status === 'APPROVED') && (
            <Button variant="secondary" disabled={busy} onClick={() => call('cancel')}>
              Batalkan
            </Button>
          )}
      </div>

      {rejecting && pickup.status === 'PENDING' && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const ok = await call('reject', { reason });
            if (ok) {
              setRejecting(false);
              setReason('');
            }
          }}
          className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3"
        >
          <Input
            label="Alasan penolakan (min. 5 karakter)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={5}
            maxLength={300}
            required
          />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={busy || reason.trim().length < 5}>
              Kirim Penolakan
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(false)} disabled={busy}>
              Batal
            </Button>
          </div>
        </form>
      )}

      {completing && pickup.status === 'APPROVED' && (
        <form onSubmit={submitComplete} className="space-y-3 rounded-xl border border-slate-200 p-3">
          <p className="font-semibold">Hasil penimbangan untuk {pickup.nasabah?.name ?? 'nasabah'}</p>
          {items.map((item, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1.5fr_1.5fr_auto]">
              <select
                className="input"
                value={item.wasteTypeId}
                onChange={(e) => updateItem(index, { wasteTypeId: e.target.value })}
              >
                <option value="">Pilih jenis sampah</option>
                {types.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
              <WeightInput
                value={item.weightKg}
                min={0.1}
                max={500}
                placeholder="4,2"
                onChange={(val) => updateItem(index, { weightKg: val })}
              />
              <Button
                variant="secondary"
                disabled={items.length === 1}
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
              >
                Hapus
              </Button>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={items.length >= 20}
              onClick={() => setItems((prev) => [...prev, { wasteTypeId: '', weightKg: '' }])}
            >
              + Tambah jenis
            </Button>
          </div>

          <Input
            label="Catatan penimbangan (opsional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Ditimbang di rumah, 5,25 kg"
          />

          <Button type="submit" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan hasil timbangan'}
          </Button>
        </form>
      )}

      {completedDeposit && (
        <div className="rounded-xl bg-green-50 p-3 text-green-800">
          <p>
            Penjemputan selesai! Setoran {completedDeposit.code} ({completedDeposit.totalWeightKg} kg) tercatat.
          </p>
          <Link href={`/setoran/${completedDeposit.id}`} className="font-semibold underline">
            Lihat setoran {completedDeposit.code}
          </Link>
        </div>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
