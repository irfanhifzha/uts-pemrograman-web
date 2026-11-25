import Link from 'next/link';
import { apiGetList, getSession } from '@/lib/api';
import { rupiah, STATUS_LABEL, STATUS_STYLE, tanggal } from '@/lib/format';

interface Deposit {
  id: string;
  code: string;
  depositedAt: string;
  totalWeightKg: string;
  estimatedValue: number;
  status: string;
  nasabah: { name: string; memberCode: string | null } | null;
  officer: { name: string } | null;
}

export default async function SetoranPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.status) query.set('status', params.status);

  const deposits = await apiGetList<Deposit>(`/deposits?${query.toString()}`);
  const meta = deposits?.meta as { page: number; totalPages: number } | undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Setoran</h1>
        {me.role !== 'NASABAH' && (
          <Link href="/setoran/baru" className="btn-primary">
            Catat Setoran
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/setoran" className="btn-secondary text-base">
          Semua
        </Link>
        <Link href="/setoran?status=CONFIRMED" className="btn-secondary text-base">
          Tercatat
        </Link>
        <Link href="/setoran?status=VOID" className="btn-secondary text-base">
          Dibatalkan
        </Link>
      </div>

      <section className="card overflow-x-auto">
        {deposits?.data.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                {me.role !== 'NASABAH' && <th>Nasabah</th>}
                <th>Berat</th>
                <th>Estimasi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {deposits.data.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-sm">{row.code}</td>
                  <td>{tanggal(row.depositedAt)}</td>
                  {me.role !== 'NASABAH' && (
                    <td>
                      {row.nasabah?.name ?? '-'}
                      <span className="block text-sm text-slate-500">{row.nasabah?.memberCode}</span>
                    </td>
                  )}
                  <td className="font-semibold">{row.totalWeightKg} kg</td>
                  <td>{rupiah(row.estimatedValue)}</td>
                  <td>
                    <span className={`badge ${STATUS_STYLE[row.status] ?? ''}`}>
                      {STATUS_LABEL[row.status] ?? row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-slate-500">Belum ada setoran.</p>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <Link
              href={`/setoran?page=${Math.max(meta.page - 1, 1)}${params.status ? `&status=${params.status}` : ''}`}
              className="btn-secondary"
            >
              Sebelumnya
            </Link>
            <span className="text-slate-600">
              Halaman {meta.page} dari {meta.totalPages}
            </span>
            <Link
              href={`/setoran?page=${Math.min(meta.page + 1, meta.totalPages)}${params.status ? `&status=${params.status}` : ''}`}
              className="btn-secondary"
            >
              Berikutnya
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
