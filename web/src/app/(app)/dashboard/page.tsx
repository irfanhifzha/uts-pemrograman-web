import Link from 'next/link';
import { apiGet, apiGetList, getSession } from '@/lib/api';
import { kg, rupiah, STATUS_LABEL, STATUS_STYLE, tanggal } from '@/lib/format';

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

export default async function DashboardPage() {
  const me = await getSession();
  if (!me) return null;

  if (me.role === 'NASABAH') {
    const balance = await apiGet<{ data: Balance }>('/me/balance');
    const deposits = await apiGetList<Deposit>('/me/deposits?limit=5');
    const pickups = await apiGetList<Pickup>('/pickups?limit=5');

    return (
      <div className="space-y-5">
        <section className="card bg-brand-600 text-white">
          <p className="text-lg text-brand-100">Saldo sampah Anda</p>
          <p className="mt-1 text-5xl font-bold">{kg(balance?.data.balanceKg ?? 0)}</p>
          <p className="mt-2 text-brand-100">
            Estimasi nilai {rupiah(balance?.data.estimatedTotalValue ?? 0)} · bukan saldo uang
          </p>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/penjemputan/baru" className="btn-primary">
            Ajukan Penjemputan
          </Link>
          <Link href="/saldo" className="btn-secondary">
            Lihat Riwayat Saldo
          </Link>
        </div>

        <section className="card">
          <h2 className="mb-3 text-xl font-bold">Setoran terakhir</h2>
          {deposits?.data.length ? (
            <table className="table">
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
                    <td className="font-mono text-sm">{row.code}</td>
                    <td>{tanggal(row.depositedAt)}</td>
                    <td className="font-semibold">{row.totalWeightKg} kg</td>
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
        </section>

        <section className="card">
          <h2 className="mb-3 text-xl font-bold">Penjemputan</h2>
          {pickups?.data.length ? (
            <ul className="space-y-2">
              {pickups.data.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2">
                  <span>
                    {row.code} · {tanggal(row.requestedDate)}
                  </span>
                  <span className={`badge ${STATUS_STYLE[row.status] ?? ''}`}>
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">Belum ada pengajuan.</p>
          )}
        </section>
      </div>
    );
  }

  const deposits = await apiGetList<Deposit>('/deposits?limit=5');
  const pending = await apiGetList<Pickup>('/pickups?status=PENDING&limit=5');

  return (
    <div className="space-y-5">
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

      <section className="card">
        <h2 className="mb-3 text-xl font-bold">
          Penjemputan menunggu {pending?.data.length ? `(${pending.data.length})` : ''}
        </h2>
        {pending?.data.length ? (
          <ul className="space-y-2">
            {pending.data.map((row) => (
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
      </section>

      <section className="card">
        <h2 className="mb-3 text-xl font-bold">Setoran terakhir</h2>
        {deposits?.data.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nasabah</th>
                <th>Berat</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {deposits.data.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-sm">{row.code}</td>
                  <td>{row.nasabah?.name ?? '-'}</td>
                  <td className="font-semibold">{row.totalWeightKg} kg</td>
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
      </section>
    </div>
  );
}
