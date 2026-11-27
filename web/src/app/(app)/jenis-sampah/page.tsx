import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WASTE_CATEGORIES } from '@rekampilah/shared';
import { apiGetList, getSession } from '@/lib/auth';
import { Pagination } from '@/components/ui';
import { WasteTypeManager, type WasteTypeRow } from '@/components/WasteTypeManager';

export default async function JenisSampahPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; isActive?: string; page?: string }>;
}) {
  const me = await getSession();
  if (!me) redirect('/login');

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.q) query.set('q', params.q);
  if (params.category) query.set('category', params.category);
  if (params.isActive) query.set('isActive', params.isActive);

  const types = await apiGetList<WasteTypeRow>(`/waste-types?${query.toString()}`);
  const meta = types?.meta as { page: number; totalPages: number } | undefined;

  function buildHref(target: number) {
    const p = new URLSearchParams({ page: String(target) });
    if (params.q) p.set('q', params.q);
    if (params.category) p.set('category', params.category);
    if (params.isActive) p.set('isActive', params.isActive);
    return `/jenis-sampah?${p.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Master Jenis Sampah & Harga Acuan</h1>
        <p className="text-slate-600">
          Harga acuan dipakai untuk estimasi nilai setoran. Perubahan harga hanya berlaku untuk
          setoran baru setelah tanggal berlaku.
        </p>
      </div>

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]" method="get">
        <div>
          <label className="label">Cari kode atau nama</label>
          <input
            name="q"
            className="input"
            defaultValue={params.q ?? ''}
            placeholder="mis. PET"
          />
        </div>
        <div>
          <label className="label">Kategori</label>
          <select name="category" defaultValue={params.category ?? ''} className="input">
            <option value="">Semua kategori</option>
            {WASTE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select name="isActive" defaultValue={params.isActive ?? ''} className="input">
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          {(params.q || params.category || params.isActive) && (
            <Link href="/jenis-sampah" className="btn-secondary">
              Reset
            </Link>
          )}
        </div>
      </form>

      <WasteTypeManager types={types?.data ?? []} canManage={me.role === 'ADMIN'} />

      {meta && meta.totalPages > 1 && (
        <Pagination page={meta.page} totalPages={meta.totalPages} buildHref={buildHref} />
      )}
    </div>
  );
}
