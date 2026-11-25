import { apiGetList } from '@/lib/api';
import { kg } from '@/lib/format';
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
  searchParams: Promise<{ rt?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ limit: '100' });
  if (params.rt) query.set('rt', params.rt);

  const households = await apiGetList<Household>(`/households?${query.toString()}`);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Data Rumah</h1>

      <div className="flex flex-wrap gap-2">
        {['', '03', '04', '05'].map((rt) => (
          <a
            key={rt || 'all'}
            href={rt ? `/rumah?rt=${rt}` : '/rumah'}
            className="btn-secondary text-base"
          >
            {rt ? `RT ${rt}` : 'Semua RT'}
          </a>
        ))}
      </div>

      <section className="card overflow-x-auto">
        {households?.data.length ? (
          <table className="table">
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
                    <p className="font-semibold">{row.headName}</p>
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
                      <span className="badge bg-amber-100 text-amber-800">Belum didata</span>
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
          </table>
        ) : (
          <p className="text-slate-500">Belum ada data rumah.</p>
        )}
      </section>

      <HouseholdForm />
    </div>
  );
}
