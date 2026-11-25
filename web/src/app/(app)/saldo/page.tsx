import { apiGet, apiGetList, getSession } from '@/lib/api';
import { kg, rupiah, tanggal } from '@/lib/format';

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

export default async function SaldoPage() {
  const me = await getSession();
  if (!me) return null;

  const balance = await apiGet<{ data: Balance }>('/me/balance');
  const ledger = await apiGetList<LedgerRow>('/me/ledger?limit=30');

  return (
    <div className="space-y-5">
      <section className="card">
        <p className="text-slate-600">Saldo sampah</p>
        <p className="text-5xl font-bold text-brand-700">{kg(balance?.data.balanceKg ?? 0)}</p>
        <p className="mt-1 text-slate-500">
          Estimasi nilai {rupiah(balance?.data.estimatedTotalValue ?? 0)} · bukan saldo uang
        </p>
        <p className="mt-3 text-sm text-slate-500">
          {balance?.data.depositCount ?? 0} setoran tercatat · total{' '}
          {kg(balance?.data.totalDepositedKg ?? 0)}
        </p>
      </section>

      <section className="card">
        <h2 className="mb-3 text-xl font-bold">Mutasi saldo</h2>
        {ledger?.data.length ? (
          <table className="table">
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
          </table>
        ) : (
          <p className="text-slate-500">Belum ada mutasi.</p>
        )}
      </section>
    </div>
  );
}
