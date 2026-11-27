import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Role } from '@rekampilah/shared';
import { getSession } from '@/lib/auth';
import { LogoutButton } from '@/components/LogoutButton';

type NavItem = { href: string; label: string; roles: Role[] };

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Beranda', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/saldo', label: 'Saldo', roles: ['NASABAH'] },
  { href: '/setoran', label: 'Setoran', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/penjemputan', label: 'Penjemputan', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/rumah', label: 'Rumah', roles: ['ADMIN', 'PETUGAS'] },
  { href: '/pemilahan', label: 'Pemilahan', roles: ['ADMIN', 'PETUGAS'] },
  { href: '/kegiatan', label: 'Kegiatan', roles: ['ADMIN', 'PETUGAS'] },
  { href: '/jenis-sampah', label: 'Jenis Sampah', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/pengguna', label: 'Pengguna', roles: ['ADMIN'] },
  { href: '/laporan', label: 'Laporan', roles: ['ADMIN'] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getSession();
  if (!me) redirect('/login');

  const items = NAV.filter((item) => item.roles.includes(me.role));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-lg font-bold text-brand-700">Rekam Pilah</p>
            <p className="text-sm text-slate-500">
              {me.name} · {me.role === 'NASABAH' ? me.memberCode : me.role}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/publik" className="text-sm text-slate-500 underline">
              Halaman publik
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row">
        <aside className="md:w-56 md:shrink-0">
          <nav aria-label="Menu utama" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <ul className="flex gap-1 overflow-x-auto md:flex-col">
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block whitespace-nowrap rounded-xl px-3 py-2.5 font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
