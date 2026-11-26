import Link from 'next/link';
import { apiGetList, requireRole } from '@/lib/auth';
import { kg } from '@/lib/format';
import { Card, EmptyState, Pagination, Table } from '@/components/ui';
import { HouseholdForm } from '@/components/HouseholdForm';

interface Household {
  id: string;
  headName: string;
  memberCount: number;
  address: string;
  rt: string;
  rw: string;
  currentRecord: { totalKg: string; residueRatio: number | null; isSorting: boolean } | null;
}

export default async function RumahPage({
  searchParams,
}: {
  searchParams: Promise<{ rt?: string; q?: string; page?: string }>;
}) {
  await requireRole(['ADMIN', 'PETUGAS']);

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.rt) query.set('rt', params.rt);
  if (params.q) query.set('q', params.q);

  const households = await apiGetList<Household>(`/households?${query.toString()}`);
  const meta = households?.meta as { page: number; totalPages: number } | undefined;

  function buildHref(overrides: { rt?: string; q?: string; page?: string }) {
    const p = new URLSearchParams();
    const merged = { rt: params.rt, q: params.q, ...overrides };
    for (const [k, v] of Object.entries(merged)) {
      if (v) p.set(k, v);
    }
    const qs = p.toString();
    return qs ? `/rumah?${qs}` : '/rumah';
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Data Rumah</h1>

      <form className="card grid gap-2 sm:grid-cols-[1fr_auto_auto]" method="get">
        {params.rt && <input type="hidden" name="rt" value={params.rt} />}
        <input
          name="q"
          className="input"
          defaultValue={params.q ?? ''}
          placeholder="Cari nama kepala keluarga atau alamat..."
        />
        <button type="submit" className="btn-primary">
          Cari
        </button>
        {(params.q || params.rt) && (
          <Link href="/rumah" className="btn-secondary">
            Reset
          </Link>
        )}
      </form>

      <div className="flex flex-wrap gap-2">
        {['', '03', '04', '05'].map((rt) => (
          <Link
            key={rt || 'all'}
            href={buildHref({ rt: rt || undefined, page: undefined })}
            className={`btn-secondary text-base ${params.rt === rt || (!params.rt && !rt) ? 'border-brand-600 text-brand-700' : ''}`}
          >
            {rt ? `RT ${rt}` : 'Semua RT'}
          </Link>
        ))}
      </div>

      <Card>
        {households?.data.length ? (
          <Table>
            <thead>
              <tr>
                <th>Kepala Keluarga</th>
                <th>RT/RW</th>
                <th>Anggota</th>
                <th>Bulan ini</th>
                <th>Residu</th>
              </tr>
            </thead>
            <tbody>
              {households.data.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link href={`/rumah/${row.id}`} className="font-semibold text-brand-700 underline">
                      {row.headName}
                    </Link>
                    <p className="text-sm text-slate-500">{row.address}</p>
                  </td>
                  <td>
                    {row.rt}/{row.rw}
                  </td>
                  <td>{row.memberCount}</td>
                  <td>
                    {row.currentRecord ? (
                      <>
                        {kg(row.currentRecord.totalKg)}
                        <span className="block text-sm text-slate-500">
                          {row.currentRecord.isSorting ? 'Memilah' : 'Belum memilah'}
                        </span>
                      </>
                    ) : (
                      <span className="badge bg-amber-100 text-amber-800">Belum didata periode ini</span>
                    )}
                  </td>
                  <td>
                    {row.currentRecord?.residueRatio === null || row.currentRecord === null
                      ? '-'
                      : `${(row.currentRecord.residueRatio * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada data rumah." />
        )}

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            buildHref={(target) => buildHref({ page: String(target) })}
          />
        )}
      </Card>

      <HouseholdForm />
    </div>
  );
}
