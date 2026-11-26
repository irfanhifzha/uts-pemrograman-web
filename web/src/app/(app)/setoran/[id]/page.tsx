import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet, getSession } from '@/lib/auth';
import { rupiah, tanggal } from '@/lib/format';
import { Badge, Card, Table } from '@/components/ui';
import { DepositVoidButton } from '@/components/DepositVoidButton';

interface DepositDetail {
  id: string;
  code: string;
  depositedAt: string;
  createdAt?: string;
  totalWeightGram: number;
  totalWeightKg: string;
  estimatedValue: number;
  status: string;
  voidReason: string | null;
  voidedAt: string | null;
  nasabah: { id: string; name: string; memberCode: string | null } | null;
  officer: { id: string; name: string } | null;
  items: {
    wasteTypeId: string;
    name: string;
    code: string;
    weightGram: number;
    weightKg: string;
    unitPricePerKg: number;
    estimatedSubtotal: number;
  }[];
}

export default async function SetoranDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const { id } = await params;
  const res = await apiGet<{ data: DepositDetail }>(`/deposits/${id}`);
  if (!res?.data) notFound();

  const deposit = res.data;
  const createdMs = deposit.createdAt ? new Date(deposit.createdAt).getTime() : new Date(deposit.depositedAt).getTime();
  const within24h = Date.now() - createdMs <= 24 * 3600 * 1000;
  const canVoid =
    deposit.status === 'CONFIRMED' &&
    (me.role === 'ADMIN' || (me.role === 'PETUGAS' && deposit.officer?.id === me.id && within24h));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/setoran" className="text-sm text-brand-700 underline">
            ← Kembali ke daftar setoran
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-bold">{deposit.code}</h1>
        </div>
        <Badge status={deposit.status} />
      </div>

      <Card className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm text-slate-500">Tanggal setoran</p>
          <p className="font-semibold">{tanggal(deposit.depositedAt)}</p>
        </div>
        <div>
          <p className="text-sm text-slate-500">Nasabah</p>
          <p className="font-semibold">
            {deposit.nasabah?.name ?? '-'} ({deposit.nasabah?.memberCode ?? '-'})
          </p>
        </div>
        <div>
          <p className="text-sm text-slate-500">Petugas pencatat</p>
          <p className="font-semibold">{deposit.officer?.name ?? '-'}</p>
        </div>
        <div>
          <p className="text-sm text-slate-500">Total berat & estimasi</p>
          <p className="text-2xl font-bold text-brand-700">{deposit.totalWeightKg} kg</p>
          <p className="text-sm text-slate-600">
            Estimasi nilai {rupiah(deposit.estimatedValue)} (bukan saldo uang)
          </p>
        </div>
      </Card>

      {deposit.status === 'VOID' && (
        <Card className="border-red-200 bg-red-50">
          <p className="font-semibold text-red-800">Setoran telah dibatalkan (Void)</p>
          <p className="text-sm text-red-700">Alasan: {deposit.voidReason ?? '-'}</p>
          {deposit.voidedAt && (
            <p className="text-xs text-red-600">Dibatalkan pada {tanggal(deposit.voidedAt)}</p>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-xl font-bold">Rincian item sampah</h2>
        <Table>
          <thead>
            <tr>
              <th>Jenis</th>
              <th>Berat</th>
              <th>Harga acuan (snapshot)</th>
              <th>Estimasi subtotal</th>
            </tr>
          </thead>
          <tbody>
            {deposit.items.map((item) => (
              <tr key={item.wasteTypeId}>
                <td>
                  <span className="font-semibold">{item.name}</span>
                  <span className="ml-2 font-mono text-xs text-slate-500">{item.code}</span>
                </td>
                <td className="font-semibold">{item.weightKg} kg</td>
                <td>{rupiah(item.unitPricePerKg)}/kg</td>
                <td>{rupiah(item.estimatedSubtotal)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {canVoid && <DepositVoidButton depositId={deposit.id} depositCode={deposit.code} />}
    </div>
  );
}
