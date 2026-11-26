import { apiGet, apiGetList, requireRole } from '@/lib/auth';
import { kg, rupiah } from '@/lib/format';
import { Card, EmptyState, Table } from '@/components/ui';

interface Summary {
  period: { from: string; to: string };
  deposits: { count: number; totalWeightKg: string; estimatedValue: number };
  activeNasabah: number;
  households: number;
  totalBalanceKg: string;
  sorting: {
    organicKg: string;
    inorganicKg: string;
    residueKg: string;
    residueRatio: number | null;
    sortedHouseholds: number;
    recordedHouseholds: number;
  };
}

interface WasteRow {
  wasteTypeId: string;
  name: string;
  totalWeightKg: string;
  estimatedValue: number;
}

interface AreaRow {
  rt: string;
  houses: number;
  sortedHouses: number;
  organic: number;
  inorganic: number;
  residue: number;
  total: number;
  residueRatio: number | null;
}

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireRole(['ADMIN']);

  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  const suffix = query.toString() ? `?${query.toString()}` : '';

  const areaPeriod = params.from?.slice(0, 7) ?? new Date().toISOString().slice(0, 7);

  const [summary, types, areasRes] = await Promise.all([
    apiGet<{ data: Summary }>(`/reports/summary${suffix}`),
    apiGetList<WasteRow>(`/reports/waste-types${suffix}`),
    apiGet<{ data: { period: string; areas: AreaRow[] } }>(`/reports/areas?period=${areaPeriod}`),
  ]);

  if (!summary) {
    return <p className="card text-slate-600">Laporan hanya dapat diakses admin.</p>;
  }

  const data = summary.data;
  const maxWeight = Math.max(...(types?.data ?? []).map((row) => Number(row.totalWeightKg)), 1);
  const areas = areasRes?.data.areas ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Laporan</h1>
        <p className="text-slate-600">
          Periode {data.period.from} sampai {data.period.to}
        </p>
      </div>

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto]" method="get">
        <div>
          <label className="label">Dari</label>
          <input type="date" name="from" defaultValue={data.period.from} className="input" />
        </div>
        <div>
          <label className="label">Sampai</label>
          <input type="date" name="to" defaultValue={data.period.to} className="input" />
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full">
            Tampilkan
          </button>
        </div>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-slate-600">Total setoran</p>
          <p className="text-3xl font-bold">{kg(data.deposits.totalWeightKg)}</p>
          <p className="text-sm text-slate-500">{data.deposits.count} transaksi</p>
        </Card>
        <Card>
          <p className="text-slate-600">Estimasi nilai</p>
          <p className="text-3xl font-bold">{rupiah(data.deposits.estimatedValue)}</p>
          <p className="text-sm text-slate-500">bukan saldo uang</p>
        </Card>
        <Card>
          <p className="text-slate-600">Saldo warga</p>
          <p className="text-3xl font-bold">{kg(data.totalBalanceKg)}</p>
          <p className="text-sm text-slate-500">{data.activeNasabah} nasabah aktif</p>
        </Card>
        <Card>
          <p className="text-slate-600">Residu</p>
          <p className="text-3xl font-bold text-red-700">{kg(data.sorting.residueKg)}</p>
          <p className="text-sm text-slate-500">
            {data.sorting.residueRatio === null
              ? '-'
              : `${(data.sorting.residueRatio * 100).toFixed(1)}% dari total`}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Pemilahan wilayah</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-slate-600">Organik</p>
            <p className="text-2xl font-bold">{kg(data.sorting.organicKg)}</p>
          </div>
          <div>
            <p className="text-slate-600">Anorganik</p>
            <p className="text-2xl font-bold">{kg(data.sorting.inorganicKg)}</p>
          </div>
          <div>
            <p className="text-slate-600">Rumah memilah</p>
            <p className="text-2xl font-bold">
              {data.sorting.sortedHouseholds}/{data.sorting.recordedHouseholds}
            </p>
            <p className="text-sm text-slate-500">dari {data.households} rumah terdata</p>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Berat per jenis sampah</h2>
        {types?.data.length ? (
          <ul className="space-y-3">
            {types.data.map((row) => (
              <li key={row.wasteTypeId}>
                <div className="flex justify-between">
                  <span className="font-semibold">{row.name}</span>
                  <span>{kg(row.totalWeightKg)}</span>
                </div>
                <div className="mt-1 h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-brand-500"
                    style={{ width: `${(Number(row.totalWeightKg) / maxWeight) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Belum ada data setoran pada periode ini." />
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Tabel residu per RT ({areasRes?.data.period ?? areaPeriod})</h2>
        {areas.length ? (
          <Table>
            <thead>
              <tr>
                <th>RT</th>
                <th>Rumah terdata</th>
                <th>Memilah</th>
                <th>Organik</th>
                <th>Anorganik</th>
                <th>Residu</th>
                <th>Total</th>
                <th>Rasio residu</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((row) => (
                <tr key={row.rt}>
                  <td className="font-semibold">RT {row.rt}</td>
                  <td>{row.houses}</td>
                  <td>{row.sortedHouses}</td>
                  <td>{kg((row.organic / 1000).toFixed(2))}</td>
                  <td>{kg((row.inorganic / 1000).toFixed(2))}</td>
                  <td className="font-semibold text-red-700">{kg((row.residue / 1000).toFixed(2))}</td>
                  <td className="font-semibold">{kg((row.total / 1000).toFixed(2))}</td>
                  <td>{row.residueRatio === null ? '-' : `${(row.residueRatio * 100).toFixed(1)}%`}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada data pemilahan per RT pada periode ini." />
        )}
      </Card>
    </div>
  );
}
