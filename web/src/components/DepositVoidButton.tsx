'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { Button, Input } from '@/components/ui';

export function DepositVoidButton({ depositId, depositCode }: { depositId: string; depositCode: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post(`/deposits/${depositId}/void`, { reason });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal membatalkan setoran');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)}>
        Batalkan Setoran (Void)
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
      <p className="font-semibold text-red-800">
        Apakah Anda yakin ingin membatalkan setoran {depositCode}? Saldo berat nasabah akan dikurangi sesuai berat setoran ini.
      </p>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <Input
        label="Alasan pembatalan (minimal 5 karakter)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        minLength={5}
        maxLength={300}
        required
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" disabled={busy || reason.trim().length < 5}>
          {busy ? 'Membatalkan...' : 'Ya, Batalkan Setoran'}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
          Batal
        </Button>
      </div>
    </form>
  );
}
