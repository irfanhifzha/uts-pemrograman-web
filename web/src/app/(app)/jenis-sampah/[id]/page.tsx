import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { apiGet, getSession } from '@/lib/auth';
import { rupiah, tanggal } from '@/lib/format';
import { Badge, Card, EmptyState, Table } from '@/components/ui';

interface PriceRow {
  id: string;
  pricePerKg: number;
  effectiveFrom: string;
}

interface WasteTypeDetail {
  data: {
    id: string;
    code: string;
    name: string;
    category: string;
    description: string | null;
    isActive: boolean;
    activePrice: { pricePerKg: number; effectiveFrom: string } | null;
    prices: PriceRow[];
  };
}

export default async function WasteTypeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await getSession();
  if (!me) redirect('/login');

  const { id } = await params;
  const res = await apiGet<WasteTypeDetail>(`/waste-types/${id}`);
  if (!res?.data) notFound();

  const type = res.data;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/jenis-sampah" className="text-sm text-brand-700 underline">
          ← Kembali ke daftar jenis sampah
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{type.name}</h1>
          <Badge
            status={type.isActive ? 'CONFIRMED' : 'VOID'}
            label={type.isActive ? 'Aktif' : 'Nonaktif'}
          />
        </div>
        <p className="text-slate-600">
          Kode <span className="font-mono font-semibold">{type.code}</span> · Kategori{' '}
          {type.category}
        </p>
        {type.description && <p className="mt-2 text-slate-700">{type.description}</p>}
      </div>

      <Card className="space-y-2">
        <h2 className="text-xl font-bold">Harga acuan aktif</h2>
        {type.activePrice ? (
          <>
            <p className="text-3xl font-bold text-brand-700">
              {rupiah(type.activePrice.pricePerKg)}
              <span className="text-lg font-medium text-slate-600"> /kg</span>
            </p>
            <p className="text-slate-600">
              Berlaku sejak {tanggal(type.activePrice.effectiveFrom)} (tanggal berlaku terbaru yang
              tidak melewati hari ini).
            </p>
          </>
        ) : (
          <p className="text-amber-700">
            Belum ada harga acuan yang berlaku. Setoran untuk jenis ini akan ditolak sampai harga
            diatur admin.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Riwayat harga acuan</h2>
        {type.prices.length ? (
          <Table>
            <thead>
              <tr>
                <th>Berlaku mulai</th>
                <th>Harga per kg</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {type.prices.map((price) => (
                <tr key={price.id}>
                  <td>{tanggal(price.effectiveFrom)}</td>
                  <td className="font-semibold">{rupiah(price.pricePerKg)}/kg</td>
                  <td>
                    {price.effectiveFrom === type.activePrice?.effectiveFrom ? (
                      <Badge status="CONFIRMED" label="Berlaku" />
                    ) : (
                      <span className="text-sm text-slate-500">Arsip</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada riwayat harga untuk jenis ini." />
        )}
      </Card>
    </div>
  );
}
