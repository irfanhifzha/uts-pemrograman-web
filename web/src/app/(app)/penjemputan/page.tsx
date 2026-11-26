import Link from 'next/link';
import { apiGetList, getSession } from '@/lib/auth';
import { tanggal } from '@/lib/format';
import { Badge, Card, EmptyState, Pagination } from '@/components/ui';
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
  deposit: { id: string; code: string } | null;
}

interface WasteType {
  id: string;
  name: string;
}

export default async function PenjemputanPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.status) query.set('status', params.status);

  const [pickups, types] = await Promise.all([
    apiGetList<Pickup>(`/pickups?${query.toString()}`),
    apiGetList<WasteType>('/waste-types?isActive=true&limit=100'),
  ]);
  const meta = pickups?.meta as { page: number; totalPages: number } | undefined;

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
                  <Link href={`/penjemputan/${row.id}`} className="font-mono text-sm text-brand-700 underline">
                    {row.code}
                  </Link>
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
                      Menghasilkan setoran{' '}
                      <Link href={`/setoran/${row.deposit.id}`} className="font-semibold underline">
                        {row.deposit.code}
                      </Link>
                    </p>
                  )}
                </div>
                <Badge status={row.status} />
              </div>

              <PickupActions pickup={row} role={me.role} types={types?.data ?? []} />
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <EmptyState title="Belum ada penjemputan." />
        </Card>
      )}

      {meta && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          buildHref={(target) => {
            const p = new URLSearchParams({ page: String(target) });
            if (params.status) p.set('status', params.status);
            return `/penjemputan?${p.toString()}`;
          }}
        />
      )}
    </div>
  );
}
