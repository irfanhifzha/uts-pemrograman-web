import { ACTIVITY_CATEGORIES } from '@rekampilah/shared';
import { apiGetList, requireRole } from '@/lib/auth';
import { Pagination } from '@/components/ui';
import { ActivityManager, type ActivityRow } from '@/components/ActivityManager';

export default async function KegiatanPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; month?: string; page?: string }>;
}) {
  const me = await requireRole(['ADMIN', 'PETUGAS']);

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.category) query.set('category', params.category);
  if (params.month) query.set('month', params.month);

  const activities = await apiGetList<ActivityRow>(`/activities?${query.toString()}`);
  const meta = activities?.meta as { page: number; totalPages: number } | undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Log Kegiatan</h1>
        <p className="text-slate-600">Catatan kegiatan edukasi, pendataan, dan koordinasi RW.</p>
      </div>

      <form className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto]" method="get">
        <div>
          <label className="label">Kategori</label>
          <select name="category" defaultValue={params.category ?? ''} className="input">
            <option value="">Semua kategori</option>
            {ACTIVITY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Bulan</label>
          <input type="month" name="month" defaultValue={params.month ?? ''} className="input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          {(params.category || params.month) && (
            <a href="/kegiatan" className="btn-secondary">
              Reset
            </a>
          )}
        </div>
      </form>

      <ActivityManager
        activities={activities?.data ?? []}
        actorId={me.id}
        actorRole={me.role}
      />

      {meta && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          buildHref={(target) => {
            const p = new URLSearchParams({ page: String(target) });
            if (params.category) p.set('category', params.category);
            if (params.month) p.set('month', params.month);
            return `/kegiatan?${p.toString()}`;
          }}
        />
      )}
    </div>
  );
}
