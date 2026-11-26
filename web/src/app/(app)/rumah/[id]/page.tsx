import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet, requireRole } from '@/lib/auth';
import { kg } from '@/lib/format';
import { Card, EmptyState, Table } from '@/components/ui';
import { HouseholdForm } from '@/components/HouseholdForm';

interface SortingHistory {
  id: string;
  period: string;
  isSorting: boolean;
  organicKg: string;
  inorganicKg: string;
  residueKg: string;
  totalKg: string;
  residueRatio: number | null;
}

interface HouseholdDetail {
  id: string;
  headName: string;
  memberCount: number;
  address: string;
  rt: string;
  rw: string;
  kelurahan: string;
  note: string | null;
  records: SortingHistory[];
}

export default async function RumahDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(['ADMIN', 'PETUGAS']);

  const { id } = await params;
  const res = await apiGet<{ data: HouseholdDetail }>(`/households/${id}`);
  if (!res?.data) notFound();

  const house = res.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/rumah" className="text-sm text-brand-700 underline">
            ← Kembali ke daftar rumah
          </Link>
          <h1 className="mt-1 text-2xl font-bold">{house.headName}</h1>
          <p className="text-slate-600">
            {house.address} · RT {house.rt}/RW {house.rw} · Kel. {house.kelurahan}
          </p>
        </div>
        <Link href={`/pemilahan?householdId=${house.id}&rt=${house.rt}`} className="btn-primary">
          Catat Pemilahan
        </Link>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold">6 catatan pemilahan terakhir</h2>
        {house.records.length ? (
          <Table>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Memilah</th>
                <th>Organik</th>
                <th>Anorganik</th>
                <th>Residu</th>
                <th>Total</th>
                <th>Rasio residu</th>
              </tr>
            </thead>
            <tbody>
              {house.records.map((rec) => (
                <tr key={rec.id}>
                  <td className="font-semibold">{rec.period}</td>
                  <td>{rec.isSorting ? 'Ya' : 'Tidak'}</td>
                  <td>{kg(rec.organicKg)}</td>
                  <td>{kg(rec.inorganicKg)}</td>
                  <td>{kg(rec.residueKg)}</td>
                  <td className="font-semibold">{kg(rec.totalKg)}</td>
                  <td>
                    {rec.residueRatio === null ? '-' : `${(rec.residueRatio * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada catatan pemilahan untuk rumah ini." />
        )}
      </Card>

      <HouseholdForm initial={house} />
    </div>
  );
}
