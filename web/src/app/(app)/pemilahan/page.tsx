import Link from 'next/link';
import { apiGet, apiGetList, requireRole } from '@/lib/auth';
import { kg } from '@/lib/format';
import { Card, EmptyState, Table } from '@/components/ui';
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

interface HouseholdItem {
  id: string;
  headName: string;
  rt: string;
}

interface SortingRecordItem {
  id: string;
  isSorting: boolean;
  organicKg: string;
  inorganicKg: string;
  residueKg: string;
  totalKg: string;
  residueRatio: number | null;
  household: { id: string; headName: string; rt: string };
}

export default async function PemilahanPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; rt?: string; householdId?: string }>;
}) {
  await requireRole(['ADMIN', 'PETUGAS']);

  const params = await searchParams;
  const now = new Date();
  const defaultPeriod = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const period = params.period && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.period) ? params.period : defaultPeriod;
  const rt = params.rt ?? '';

  const houseQuery = new URLSearchParams({ limit: '100' });
  if (rt) houseQuery.set('rt', rt);

  const recQuery = new URLSearchParams({ period, limit: '100' });
  if (rt) recQuery.set('rt', rt);

  const [households, records, summary] = await Promise.all([
    apiGetList<HouseholdItem>(`/households?${houseQuery.toString()}`),
    apiGetList<SortingRecordItem>(`/sorting-records?${recQuery.toString()}`),
    apiGet<{ data: { period: string; areas: Area[] } }>(`/sorting-records/summary?period=${period}`),
  ]);

  const recordMap = new Map((records?.data ?? []).map((rec) => [rec.household.id, rec]));
  const householdRows = (households?.data ?? []).map((house) => {
    const rec = recordMap.get(house.id) ?? null;
    return {
      ...house,
      filled: rec !== null,
      existing: rec,
    };
  });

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

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto]" method="get">
        <div>
          <label className="label">Periode</label>
          <input type="month" name="period" defaultValue={period} className="input" />
        </div>
        <div>
          <label className="label">Filter RT</label>
          <select name="rt" defaultValue={rt} className="input">
            <option value="">Semua RT</option>
            <option value="03">RT 03</option>
            <option value="04">RT 04</option>
            <option value="05">RT 05</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary">
            Terapkan
          </button>
        </div>
      </form>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-slate-600">Organik</p>
          <p className="text-2xl font-bold">{kg(total.organic / 1000)}</p>
        </Card>
        <Card>
          <p className="text-slate-600">Anorganik</p>
          <p className="text-2xl font-bold">{kg(total.inorganic / 1000)}</p>
        </Card>
        <Card>
          <p className="text-slate-600">Residu</p>
          <p className="text-2xl font-bold text-red-700">{kg(total.residue / 1000)}</p>
          <p className="text-sm text-slate-500">
            {totalAll === 0 ? '-' : `${((total.residue / totalAll) * 100).toFixed(1)}% dari total`}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Status rumah periode {period}</h2>
        {householdRows.length ? (
          <Table>
            <thead>
              <tr>
                <th>Kepala Keluarga</th>
                <th>RT</th>
                <th>Status</th>
                <th>Total</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {householdRows.map((row) => (
                <tr key={row.id}>
                  <td className="font-semibold">{row.headName}</td>
                  <td>RT {row.rt}</td>
                  <td>
                    {row.existing ? (
                      <span className="badge bg-green-100 text-green-800">
                        Terisi ({row.existing.isSorting ? 'Memilah' : 'Belum memilah'})
                      </span>
                    ) : (
                      <span className="badge bg-amber-100 text-amber-800">Belum terisi</span>
                    )}
                  </td>
                  <td>{row.existing ? kg(row.existing.totalKg) : '-'}</td>
                  <td>
                    <Link
                      href={`/pemilahan?period=${period}${rt ? `&rt=${rt}` : ''}&householdId=${row.id}#form-pemilahan`}
                      className="text-brand-700 underline"
                    >
                      {row.existing ? 'Ubah' : 'Isi'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada rumah pada filter ini." />
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Rekap per RT</h2>
        {areas.length ? (
          <Table>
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
          </Table>
        ) : (
          <EmptyState title="Belum ada catatan pada periode ini." />
        )}
      </Card>

      <SortingForm
        households={householdRows}
        defaultPeriod={period}
        initialHouseholdId={params.householdId}
      />
    </div>
  );
}
