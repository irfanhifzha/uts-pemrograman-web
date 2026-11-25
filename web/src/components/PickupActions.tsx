'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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

export function PickupActions({ pickup, role, types }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [completing, setCompleting] = useState(false);
  const [wasteTypeId, setWasteTypeId] = useState('');
  const [weightKg, setWeightKg] = useState('');

  async function call(path: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/pickups/${pickup.id}/${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error?.message ?? 'Aksi gagal');
        return false;
      }
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  function reject() {
    const reason = window.prompt('Alasan penolakan (minimal 5 karakter):');
    if (reason) void call('reject', { reason });
  }

  const staff = role === 'ADMIN' || role === 'PETUGAS';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {staff && pickup.status === 'PENDING' && (
          <>
            <button
              className="btn-primary text-base"
              disabled={busy}
              onClick={() =>
                call('approve', { scheduledAt: `${pickup.requestedDate}T01:00:00.000Z` })
              }
            >
              Setujui
            </button>
            <button className="btn-danger text-base" disabled={busy} onClick={reject}>
              Tolak
            </button>
          </>
        )}

        {staff && pickup.status === 'APPROVED' && (
          <button className="btn-primary text-base" disabled={busy} onClick={() => setCompleting((v) => !v)}>
            Selesaikan (timbang)
          </button>
        )}

        {role === 'NASABAH' && (pickup.status === 'PENDING' || pickup.status === 'APPROVED') && (
          <button className="btn-secondary text-base" disabled={busy} onClick={() => call('cancel')}>
            Batalkan
          </button>
        )}
      </div>

      {completing && pickup.status === 'APPROVED' && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <select className="input" value={wasteTypeId} onChange={(e) => setWasteTypeId(e.target.value)}>
            <option value="">Pilih jenis sampah</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <input
            className="input"
            inputMode="decimal"
            placeholder="Berat (kg), contoh 4,2"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
          />
          <button
            className="btn-primary"
            disabled={busy || !wasteTypeId || !weightKg}
            onClick={async () => {
              const ok = await call('complete', {
                items: [{ wasteTypeId, weightKg: Number(weightKg.replace(',', '.')) }],
              });
              if (ok) {
                setCompleting(false);
                setWeightKg('');
                setWasteTypeId('');
              }
            }}
          >
            Simpan hasil timbangan
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
