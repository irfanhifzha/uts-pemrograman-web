'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { Button } from '@/components/ui';

export function UserStatusButton({
  userId,
  currentStatus,
  isSelf,
}: {
  userId: string;
  currentStatus: 'ACTIVE' | 'INACTIVE';
  isSelf: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (isSelf) {
    return <span className="text-sm text-slate-500">Akun sendiri</span>;
  }

  const nextStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/users/${userId}/status`, { status: nextStatus });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal mengubah status');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        variant={currentStatus === 'ACTIVE' ? 'danger' : 'secondary'}
        className="min-h-[40px] px-3 py-1 text-sm"
        disabled={busy}
        onClick={toggle}
      >
        {busy ? 'Memproses...' : currentStatus === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
      </Button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
