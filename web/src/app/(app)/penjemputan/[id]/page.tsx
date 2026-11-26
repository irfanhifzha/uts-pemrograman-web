import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet, apiGetList, getSession } from '@/lib/auth';
import { tanggal } from '@/lib/format';
import { Badge, Card } from '@/components/ui';
import { PickupActions } from '@/components/PickupActions';

interface PickupDetail {
  id: string;
  code: string;
  requestedDate: string;
  timeWindow: string;
  address: string;
  note: string | null;
  estimatedWeightKg: string | null;
  status: string;
  scheduledAt: string | null;
  rejectionReason: string | null;
  nasabah: { id: string; name: string; memberCode: string | null } | null;
  officer: { id: string; name: string } | null;
  deposit: { id: string; code: string; totalWeightKg: string } | null;
}

export default async function PenjemputanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await getSession();
  if (!me) return null;

  const { id } = await params;
  const [pickupRes, typesRes] = await Promise.all([
    apiGet<{ data: PickupDetail }>(`/pickups/${id}`),
    apiGetList<{ id: string; name: string }>('/waste-types?isActive=true&limit=100'),
  ]);

  if (!pickupRes?.data) notFound();
  const pickup = pickupRes.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/penjemputan" className="text-sm text-brand-700 underline">
            ← Kembali ke penjemputan
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-bold">{pickup.code}</h1>
        </div>
        <Badge status={pickup.status} />
      </div>

      <Card className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm text-slate-500">Nasabah</p>
          <p className="font-semibold">
            {pickup.nasabah?.name ?? '-'} ({pickup.nasabah?.memberCode ?? '-'})
          </p>
        </div>
        <div>
          <p className="text-sm text-slate-500">Jadwal diminta</p>
          <p className="font-semibold">
            {tanggal(pickup.requestedDate)} · {pickup.timeWindow}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-sm text-slate-500">Alamat</p>
          <p className="font-semibold">{pickup.address}</p>
        </div>
        {pickup.estimatedWeightKg && (
          <div>
            <p className="text-sm text-slate-500">Perkiraan berat</p>
            <p className="font-semibold">{pickup.estimatedWeightKg} kg</p>
          </div>
        )}
        {pickup.scheduledAt && (
          <div>
            <p className="text-sm text-slate-500">Dijadwalkan</p>
            <p className="font-semibold">{tanggal(pickup.scheduledAt)}</p>
          </div>
        )}
        {pickup.note && (
          <div className="sm:col-span-2">
            <p className="text-sm text-slate-500">Catatan</p>
            <p>{pickup.note}</p>
          </div>
        )}
        {pickup.rejectionReason && (
          <div className="sm:col-span-2">
            <p className="text-sm text-red-700">Alasan penolakan: {pickup.rejectionReason}</p>
          </div>
        )}
        {pickup.deposit && (
          <div className="sm:col-span-2">
            <p className="text-sm text-slate-500">Setoran hasil penjemputan</p>
            <Link href={`/setoran/${pickup.deposit.id}`} className="font-semibold text-brand-700 underline">
              {pickup.deposit.code} ({pickup.deposit.totalWeightKg} kg)
            </Link>
          </div>
        )}
      </Card>

      <Card>
        <PickupActions pickup={pickup} role={me.role} types={typesRes?.data ?? []} />
      </Card>
    </div>
  );
}
