import Link from 'next/link';
import { apiGetList, getSession } from '@/lib/auth';
import { rupiah, tanggal } from '@/lib/format';
import { Badge, Card, EmptyState, Pagination, Table } from '@/components/ui';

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
  searchParams: Promise<{ page?: string; status?: string; from?: string; to?: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.status) query.set('status', params.status);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);

  const endpoint = me.role === 'NASABAH' ? `/me/deposits?${query.toString()}` : `/deposits?${query.toString()}`;
  const deposits = await apiGetList<Deposit>(endpoint);
  const meta = deposits?.meta as { page: number; totalPages: number } | undefined;

  function buildHref(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams();
    const merged = {
      status: params.status,
      from: params.from,
      to: params.to,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) p.set(k, v);
    }
    const qs = p.toString();
    return qs ? `/setoran?${qs}` : '/setoran';
  }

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
        <Link href={buildHref({ status: undefined, page: undefined })} className="btn-secondary text-base">
          Semua
        </Link>
        <Link href={buildHref({ status: 'CONFIRMED', page: undefined })} className="btn-secondary text-base">
          Tercatat
        </Link>
        <Link href={buildHref({ status: 'VOID', page: undefined })} className="btn-secondary text-base">
          Dibatalkan
        </Link>
      </div>

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto]" method="get">
        {params.status && <input type="hidden" name="status" value={params.status} />}
        <div>
          <label className="label">Dari tanggal</label>
          <input type="date" name="from" defaultValue={params.from ?? ''} className="input" />
        </div>
        <div>
          <label className="label">Sampai tanggal</label>
          <input type="date" name="to" defaultValue={params.to ?? ''} className="input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          {(params.from || params.to || params.status) && (
            <Link href="/setoran" className="btn-secondary">
              Reset
            </Link>
          )}
        </div>
      </form>

      <Card>
        {deposits?.data.length ? (
          <Table>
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
                  <td className="font-mono text-sm">
                    <Link href={`/setoran/${row.id}`} className="font-semibold text-brand-700 underline">
                      {row.code}
                    </Link>
                  </td>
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
                    <Badge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada setoran." />
        )}

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            buildHref={(target) => buildHref({ page: String(target) })}
          />
        )}
      </Card>
    </div>
  );
}
