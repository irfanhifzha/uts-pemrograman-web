import Link from 'next/link';
import { apiGetList, getSession } from '@/lib/api';
import { STATUS_LABEL, STATUS_STYLE, tanggal } from '@/lib/format';
import { PickupActions } from '@/components/PickupActions';

interface Pickup {
  id: string;
  code: string;
  requestedDate: string;
  timeWindow: string;
  address: string;
  note: string | null;
  status: string;
  scheduledAt: string | null;
  rejectionReason: string | null;
  nasabah: { id: string; name: string } | null;
  deposit: { code: string } | null;
}

interface WasteType {
  id: string;
  name: string;
}

export default async function PenjemputanPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const params = await searchParams;
  const query = params.status ? `?status=${params.status}&limit=50` : '?limit=50';
  const pickups = await apiGetList<Pickup>(`/pickups${query}`);
  const types = await apiGetList<WasteType>('/waste-types?isActive=true&limit=100');

  const tabs = [
    { key: '', label: 'Semua' },
    { key: 'PENDING', label: 'Menunggu' },
    { key: 'APPROVED', label: 'Disetujui' },
    { key: 'COMPLETED', label: 'Selesai' },
    { key: 'REJECTED', label: 'Ditolak' },
    { key: 'CANCELED', label: 'Dibatalkan' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Penjemputan</h1>
        {me.role === 'NASABAH' && (
          <Link href="/penjemputan/baru" className="btn-primary">
            Ajukan Penjemputan
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.key ? `/penjemputan?status=${tab.key}` : '/penjemputan'}
            className="btn-secondary text-base"
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {pickups?.data.length ? (
        <ul className="space-y-3">
          {pickups.data.map((row) => (
            <li key={row.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm text-slate-500">{row.code}</p>
                  <p className="text-lg font-bold">{row.nasabah?.name ?? '-'}</p>
                  <p className="text-slate-600">
                    {tanggal(row.requestedDate)} · {row.timeWindow} · {row.address}
                  </p>
                  {row.note && <p className="text-sm text-slate-500">Catatan: {row.note}</p>}
                  {row.rejectionReason && (
                    <p className="text-sm text-red-700">Alasan: {row.rejectionReason}</p>
                  )}
                  {row.deposit && (
                    <p className="text-sm text-green-700">
                      Menghasilkan setoran {row.deposit.code}
                    </p>
                  )}
                </div>
                <span className={`badge ${STATUS_STYLE[row.status] ?? ''}`}>
                  {STATUS_LABEL[row.status] ?? row.status}
                </span>
              </div>

              <PickupActions pickup={row} role={me.role} types={types?.data ?? []} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="card text-slate-500">Belum ada penjemputan.</p>
      )}
    </div>
  );
}
