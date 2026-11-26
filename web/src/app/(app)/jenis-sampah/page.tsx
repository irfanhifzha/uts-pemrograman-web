import { apiGetList, requireRole } from '@/lib/auth';
import { WasteTypeManager, type WasteTypeRow } from '@/components/WasteTypeManager';

export default async function JenisSampahPage() {
  await requireRole(['ADMIN']);

  const types = await apiGetList<WasteTypeRow>('/waste-types?limit=100');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Master Jenis Sampah & Harga Acuan</h1>
        <p className="text-slate-600">
          Perubahan harga hanya berlaku untuk setoran baru setelah tanggal berlaku.
        </p>
      </div>

      <WasteTypeManager types={types?.data ?? []} />
    </div>
  );
}
