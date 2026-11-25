import { apiGet, apiGetList } from '@/lib/api';
import { kg, rupiah } from '@/lib/format';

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

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  const suffix = query.toString() ? `?${query.toString()}` : '';

  const summary = await apiGet<{ data: Summary }>(`/reports/summary${suffix}`);
  const types = await apiGetList<WasteRow>(`/reports/waste-types${suffix}`);

  if (!summary) {
    return <p className="card text-slate-600">Laporan hanya dapat diakses admin.</p>;
  }

  const data = summary.data;
  const maxWeight = Math.max(...(types?.data ?? []).map((row) => Number(row.totalWeightKg)), 1);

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
        <div className="card">
          <p className="text-slate-600">Total setoran</p>
          <p className="text-3xl font-bold">{kg(data.deposits.totalWeightKg)}</p>
          <p className="text-sm text-slate-500">{data.deposits.count} transaksi</p>
        </div>
        <div className="card">
          <p className="text-slate-600">Estimasi nilai</p>
          <p className="text-3xl font-bold">{rupiah(data.deposits.estimatedValue)}</p>
          <p className="text-sm text-slate-500">bukan saldo uang</p>
        </div>
        <div className="card">
          <p className="text-slate-600">Saldo warga</p>
          <p className="text-3xl font-bold">{kg(data.totalBalanceKg)}</p>
          <p className="text-sm text-slate-500">{data.activeNasabah} nasabah aktif</p>
        </div>
        <div className="card">
          <p className="text-slate-600">Residu</p>
          <p className="text-3xl font-bold text-red-700">{kg(data.sorting.residueKg)}</p>
          <p className="text-sm text-slate-500">
            {data.sorting.residueRatio === null
              ? '-'
              : `${(data.sorting.residueRatio * 100).toFixed(1)}% dari total`}
          </p>
        </div>
      </div>

      <section className="card">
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
      </section>

      <section className="card">
        <h2 className="mb-3 text-xl font-bold">Berat per jenis sampah</h2>
        {types?.data.length ? (
          <ul className="space-y-3">
            {types.data.map((row) => (
              <li key={row.wasteTypeId}>
                <div className="flex justify-between">
                  <span className="font-semibold">{row.name}</span>
                  <span>{row.totalWeightKg} kg</span>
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
          <p className="text-slate-500">Belum ada data pada periode ini.</p>
        )}
      </section>
    </div>
  );
}
