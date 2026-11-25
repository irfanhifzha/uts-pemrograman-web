import { apiGet, apiGetList } from '@/lib/api';
import { kg } from '@/lib/format';
import { SortingForm } from '@/components/SortingForm';

interface Area {
  rt: string;
  houses: number;
  sortedHouses: number;
  organic: number;
  inorganic: number;
  residue: number;
  total: number;
  residueRatio: number | null;
}

export default async function PemilahanPage() {
  const now = new Date();
  const period = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const households = await apiGetList<{ id: string; headName: string; rt: string }>('/households?limit=100');
  const summary = await apiGet<{ data: { period: string; areas: Area[] } }>(
    `/sorting-records/summary?period=${period}`,
  );

  const areas = summary?.data.areas ?? [];
  const total = areas.reduce(
    (acc, row) => ({
      organic: acc.organic + row.organic,
      inorganic: acc.inorganic + row.inorganic,
      residue: acc.residue + row.residue,
    }),
    { organic: 0, inorganic: 0, residue: 0 },
  );
  const totalAll = total.organic + total.inorganic + total.residue;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Pemilahan {period}</h1>
        <p className="text-slate-600">Catatan volume sampah per rumah, per bulan.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <p className="text-slate-600">Organik</p>
          <p className="text-2xl font-bold">{kg(total.organic / 1000)}</p>
        </div>
        <div className="card">
          <p className="text-slate-600">Anorganik</p>
          <p className="text-2xl font-bold">{kg(total.inorganic / 1000)}</p>
        </div>
        <div className="card">
          <p className="text-slate-600">Residu</p>
          <p className="text-2xl font-bold text-red-700">{kg(total.residue / 1000)}</p>
          <p className="text-sm text-slate-500">
            {totalAll === 0 ? '-' : `${((total.residue / totalAll) * 100).toFixed(1)}% dari total`}
          </p>
        </div>
      </div>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 text-xl font-bold">Rekap per RT</h2>
        {areas.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>RT</th>
                <th>Rumah</th>
                <th>Memilah</th>
                <th>Total</th>
                <th>Residu</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((row) => (
                <tr key={row.rt}>
                  <td className="font-semibold">RT {row.rt}</td>
                  <td>{row.houses}</td>
                  <td>{row.sortedHouses}</td>
                  <td>{kg(row.total / 1000)}</td>
                  <td>
                    {row.residueRatio === null ? '-' : `${(row.residueRatio * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-slate-500">Belum ada catatan pada periode ini.</p>
        )}
      </section>

      <SortingForm households={households?.data ?? []} defaultPeriod={period} />
    </div>
  );
}
