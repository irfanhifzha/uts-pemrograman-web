import { apiGet, apiGetList, getSession } from '@/lib/auth';
import { kg, rupiah, tanggal } from '@/lib/format';
import { Card, EmptyState, Pagination, Table } from '@/components/ui';

interface Balance {
  balanceGram: number;
  balanceKg: string;
  totalDepositedKg: string;
  estimatedTotalValue: number;
  depositCount: number;
}

interface LedgerRow {
  id: string;
  direction: 'CREDIT' | 'DEBIT';
  weightDeltaKg: string;
  weightAfterKg: string;
  refType: string;
  note: string | null;
  createdAt: string;
}

export default async function SaldoPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; from?: string; to?: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);

  const [balance, ledger] = await Promise.all([
    apiGet<{ data: Balance }>('/me/balance'),
    apiGetList<LedgerRow>(`/me/ledger?${query.toString()}`),
  ]);
  const meta = ledger?.meta as { page: number; totalPages: number } | undefined;

  return (
    <div className="space-y-5">
      <Card>
        <p className="text-slate-600">Saldo sampah</p>
        <p className="text-5xl font-bold text-brand-700">{kg(balance?.data.balanceKg ?? 0)}</p>
        <p className="mt-1 text-slate-500">
          Estimasi nilai {rupiah(balance?.data.estimatedTotalValue ?? 0)} · bukan saldo uang
        </p>
        <p className="mt-3 text-sm text-slate-500">
          {balance?.data.depositCount ?? 0} setoran tercatat · total{' '}
          {kg(balance?.data.totalDepositedKg ?? 0)}
        </p>
      </Card>

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto]" method="get">
        <div>
          <label className="label">Dari</label>
          <input type="date" name="from" defaultValue={params.from ?? ''} className="input" />
        </div>
        <div>
          <label className="label">Sampai</label>
          <input type="date" name="to" defaultValue={params.to ?? ''} className="input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          {(params.from || params.to) && (
            <a href="/saldo" className="btn-secondary">
              Reset
            </a>
          )}
        </div>
      </form>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Mutasi saldo</h2>
        {ledger?.data.length ? (
          <Table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Berat</th>
                <th>Saldo</th>
              </tr>
            </thead>
            <tbody>
              {ledger.data.map((row) => (
                <tr key={row.id}>
                  <td>{tanggal(row.createdAt)}</td>
                  <td>
                    <p>{row.note ?? row.refType}</p>
                    <p className="text-sm text-slate-500">
                      {row.direction === 'CREDIT' ? 'Masuk' : 'Keluar'}
                    </p>
                  </td>
                  <td
                    className={
                      row.direction === 'CREDIT' ? 'font-semibold text-green-700' : 'font-semibold text-red-700'
                    }
                  >
                    {row.direction === 'CREDIT' ? '+' : '−'}
                    {row.weightDeltaKg} kg
                  </td>
                  <td>{row.weightAfterKg} kg</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada mutasi saldo." />
        )}

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            buildHref={(target) => {
              const p = new URLSearchParams({ page: String(target) });
              if (params.from) p.set('from', params.from);
              if (params.to) p.set('to', params.to);
              return `/saldo?${p.toString()}`;
            }}
          />
        )}
      </Card>
    </div>
  );
}
