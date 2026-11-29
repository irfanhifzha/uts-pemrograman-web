import Link from 'next/link';
import { apiGet, apiGetList, getSession } from '@/lib/auth';
import { kg, rupiah, tanggal } from '@/lib/format';
import { Badge, Card, EmptyState, Table } from '@/components/ui';

interface Balance {
  balanceGram: number;
  balanceKg: string;
  estimatedTotalValue: number;
  depositCount: number;
}

interface Deposit {
  id: string;
  code: string;
  depositedAt: string;
  totalWeightKg: string;
  estimatedValue: number;
  status: string;
  nasabah: { name: string } | null;
}

interface Pickup {
  id: string;
  code: string;
  requestedDate: string;
  status: string;
  nasabah: { name: string } | null;
}

interface HouseholdRow {
  id: string;
  currentRecord: unknown | null;
}

interface AdminSummary {
  deposits: { count: number; totalWeightKg: string; estimatedValue: number };
  activeNasabah: number;
  households: number;
  sorting: { residueKg: string; residueRatio: number | null };
}

export default async function DashboardPage() {
  const me = await getSession();
  if (!me) return null;

  if (me.role === 'NASABAH') {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10);

    const [balance, deposits, monthDeposits, pickups] = await Promise.all([
      apiGet<{ data: Balance }>('/me/balance'),
      apiGetList<Deposit>('/me/deposits?limit=5'),
      apiGetList<Deposit>(`/me/deposits?from=${monthStart}&status=CONFIRMED&limit=100`),
      apiGetList<Pickup>('/pickups?limit=10'),
    ]);

    const activePickups = (pickups?.data ?? []).filter(
      (row) => row.status === 'PENDING' || row.status === 'APPROVED',
    );
    const monthCount = (monthDeposits?.data ?? []).length;

    return (
      <div className="space-y-5">
        <section className="card bg-brand-600 text-white !bg-green-800">
          <p className="text-lg text-brand-100">Saldo sampah Anda</p>
          <p className="mt-1 text-5xl font-bold">{kg(balance?.data.balanceKg ?? 0)}</p>
          <p className="mt-2 text-brand-100">
            Estimasi nilai {rupiah(balance?.data.estimatedTotalValue ?? 0)} · bukan saldo uang
          </p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm text-brand-100">
            <span>Setoran bulan ini: {monthCount} kali</span>
            <span>Penjemputan aktif: {activePickups.length}/3</span>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/penjemputan/baru" className="btn-primary">
            Ajukan Penjemputan
          </Link>
          <Link href="/saldo" className="btn-secondary">
            Lihat Riwayat Saldo
          </Link>
        </div>

        <Card>
          <h2 className="mb-3 text-xl font-bold">Setoran terakhir</h2>
          {deposits?.data.length ? (
            <Table>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Tanggal</th>
                  <th>Berat</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {deposits.data.map((row) => (
                  <tr key={row.id}>
                    <td className="font-mono text-sm">
                      <Link href={`/setoran/${row.id}`} className="text-brand-700 underline">
                        {row.code}
                      </Link>
                    </td>
                    <td>{tanggal(row.depositedAt)}</td>
                    <td className="font-semibold">{row.totalWeightKg} kg</td>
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
        </Card>

        <Card>
          <h2 className="mb-3 text-xl font-bold">Penjemputan</h2>
          {pickups?.data.length ? (
            <ul className="space-y-2">
              {pickups.data.slice(0, 5).map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2">
                  <span>
                    {row.code} · {tanggal(row.requestedDate)}
                  </span>
                  <Badge status={row.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Belum ada pengajuan penjemputan." />
          )}
        </Card>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  if (me.role === 'ADMIN') {
    const [summaryRes, deposits, pending, approved] = await Promise.all([
      apiGet<{ data: AdminSummary }>('/reports/summary'),
      apiGetList<Deposit>('/deposits?limit=5'),
      apiGetList<Pickup>('/pickups?status=PENDING&limit=10'),
      apiGetList<Pickup>('/pickups?status=APPROVED&limit=10'),
    ]);

    const summary = summaryRes?.data;
    const queueCount =
      ((pending?.meta as { total?: number } | undefined)?.total ?? pending?.data.length ?? 0) +
      ((approved?.meta as { total?: number } | undefined)?.total ?? approved?.data.length ?? 0);

    return (
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-sm text-slate-600">Total nasabah aktif</p>
            <p className="mt-1 text-3xl font-bold">{summary?.activeNasabah ?? 0}</p>
          </Card>
          <Card>
            <p className="text-sm text-slate-600">Berat bulan ini</p>
            <p className="mt-1 text-3xl font-bold text-brand-700">
              {kg(summary?.deposits.totalWeightKg ?? 0)}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-slate-600">Residu RW</p>
            <p className="mt-1 text-3xl font-bold text-red-700">
              {kg(summary?.sorting.residueKg ?? 0)}
            </p>
            <p className="text-xs text-slate-500">
              {summary?.sorting.residueRatio === null || summary?.sorting.residueRatio === undefined
                ? 'Belum ada data'
                : `${(summary.sorting.residueRatio * 100).toFixed(1)}% dari total`}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-slate-600">Antrean penjemputan</p>
            <p className="mt-1 text-3xl font-bold">{queueCount}</p>
          </Card>
        </div>

        <StaffQuickPanels deposits={deposits?.data ?? []} pending={pending?.data ?? []} />
      </div>
    );
  }

  const [todayDeposits, deposits, pending, households] = await Promise.all([
    apiGetList<Deposit>(`/deposits?from=${today}&to=${today}&status=CONFIRMED&limit=100`),
    apiGetList<Deposit>('/deposits?limit=5'),
    apiGetList<Pickup>('/pickups?status=PENDING&limit=5'),
    apiGetList<HouseholdRow>('/households?limit=100'),
  ]);

  const unrecordedCount = (households?.data ?? []).filter((row) => row.currentRecord === null).length;
  const todayCount =
    (todayDeposits?.meta as { total?: number } | undefined)?.total ?? todayDeposits?.data.length ?? 0;
  const pendingCount =
    (pending?.meta as { total?: number } | undefined)?.total ?? pending?.data.length ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-600">Setoran hari ini</p>
          <p className="mt-1 text-3xl font-bold text-brand-700">{todayCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-600">Penjemputan menunggu</p>
          <p className="mt-1 text-3xl font-bold">{pendingCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-600">Rumah belum didata periode ini</p>
          <p className="mt-1 text-3xl font-bold text-amber-700">{unrecordedCount}</p>
        </Card>
      </div>

      <StaffQuickPanels deposits={deposits?.data ?? []} pending={pending?.data ?? []} />
    </div>
  );
}

function StaffQuickPanels({ deposits, pending }: { deposits: Deposit[]; pending: Pickup[] }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/setoran/baru" className="btn-primary">
          Catat Setoran
        </Link>
        <Link href="/penjemputan" className="btn-secondary">
          Antrean Penjemputan
        </Link>
        <Link href="/pemilahan" className="btn-secondary">
          Input Pemilahan
        </Link>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold">
          Penjemputan menunggu {pending.length ? `(${pending.length})` : ''}
        </h2>
        {pending.length ? (
          <ul className="space-y-2">
            {pending.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2">
                <span>
                  {row.code} · {row.nasabah?.name ?? '-'} · {tanggal(row.requestedDate)}
                </span>
                <Link href="/penjemputan" className="text-brand-700 underline">
                  Proses
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">Tidak ada antrean.</p>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Setoran terakhir</h2>
        {deposits.length ? (
          <Table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nasabah</th>
                <th>Berat</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-sm">
                    <Link href={`/setoran/${row.id}`} className="text-brand-700 underline">
                      {row.code}
                    </Link>
                  </td>
                  <td>{row.nasabah?.name ?? '-'}</td>
                  <td className="font-semibold">{row.totalWeightKg} kg</td>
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
      </Card>
    </>
  );
}
