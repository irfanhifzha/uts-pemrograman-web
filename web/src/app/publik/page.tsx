import { API_BASE } from '@/lib/auth';
import { kg, rupiah } from '@/lib/format';
import { WhatsAppShareButton } from '@/components/WhatsAppShareButton';

export const revalidate = 60;

interface Stats {
  period: string;
  households: number;
  householdsRecorded: number;
  householdsSorting: number;
  organicKg: string;
  inorganicKg: string;
  residueKg: string;
  totalKg: string;
  residueRatio: number | null;
  deposits: { count: number; totalWeightKg: string; estimatedValue: number };
}

async function fetchPublicStats(): Promise<Stats | null> {
  try {
    const res = await fetch(`${API_BASE}/public/stats`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data: Stats };
    return body.data;
  } catch {
    return null;
  }
}

export default async function PublikPage() {
  const data = await fetchPublicStats();

  const shareText = data
    ? `Rekam Pilah RW 07 (${data.period}): Total sampah terkelola ${kg(data.totalKg)} (Organik ${kg(data.organicKg)}, Anorganik ${kg(data.inorganicKg)}), Residu TPA ${kg(data.residueKg)}, ${data.householdsSorting} dari ${data.households} rumah aktif memilah, dan ${kg(data.deposits.totalWeightKg)} setoran tercatat.`
    : 'Rekam Pilah RW 07 — Pantau pengelolaan sampah warga RW 07.';

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-brand-700">Rekam Pilah RW 07</h1>
          <p className="text-slate-600">Ringkasan pengelolaan sampah warga, {data?.period ?? '-'}</p>
        </div>
        {data && <WhatsAppShareButton text={shareText} />}
      </header>

      {!data ? (
        <p className="card text-slate-600">Data belum tersedia.</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="card">
              <p className="text-slate-600">Sampah terkelola</p>
              <p className="text-4xl font-bold text-brand-700">{kg(data.totalKg)}</p>
              <p className="mt-1 text-sm text-slate-500">
                Organik {kg(data.organicKg)} · Anorganik {kg(data.inorganicKg)}
              </p>
            </div>
            <div className="card">
              <p className="text-slate-600">Residu ke TPA</p>
              <p className="text-4xl font-bold text-red-700">{kg(data.residueKg)}</p>
              <p className="mt-1 text-sm text-slate-500">
                {data.residueRatio === null
                  ? 'Belum ada data'
                  : `${(data.residueRatio * 100).toFixed(1)}% dari total sampah tercatat`}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card">
              <p className="text-slate-600">Rumah terdata</p>
              <p className="text-3xl font-bold">{data.householdsRecorded}</p>
              <p className="text-sm text-slate-500">dari {data.households} rumah</p>
            </div>
            <div className="card">
              <p className="text-slate-600">Rumah memilah</p>
              <p className="text-3xl font-bold">{data.householdsSorting}</p>
            </div>
            <div className="card">
              <p className="text-slate-600">Setoran tercatat</p>
              <p className="text-3xl font-bold">{kg(data.deposits.totalWeightKg)}</p>
              <p className="text-sm text-slate-500">{data.deposits.count} transaksi</p>
            </div>
          </div>

          <div className="card">
            <p className="text-slate-600">Estimasi nilai sampah</p>
            <p className="text-2xl font-bold">{rupiah(data.deposits.estimatedValue)}</p>
            <p className="mt-1 text-sm text-slate-500">
              Estimasi berdasarkan harga acuan. Bukan saldo uang yang dapat ditarik.
            </p>
          </div>

          <p className="text-sm text-slate-500">
            Halaman ini hanya menampilkan angka agregat. Nama dan alamat warga tidak ditampilkan.
          </p>
        </div>
      )}

      <footer className="mt-8 text-sm text-slate-500">
        <a href="/login" className="underline">
          Masuk untuk pengurus
        </a>
      </footer>
    </main>
  );
}
