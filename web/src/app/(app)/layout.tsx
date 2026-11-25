import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';
import { LogoutButton } from '@/components/LogoutButton';

type NavItem = { href: string; label: string; roles: Array<'ADMIN' | 'PETUGAS' | 'NASABAH'> };

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Beranda', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/saldo', label: 'Saldo', roles: ['NASABAH', 'PETUGAS', 'ADMIN'] },
  { href: '/setoran', label: 'Setoran', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/penjemputan', label: 'Penjemputan', roles: ['ADMIN', 'PETUGAS', 'NASABAH'] },
  { href: '/rumah', label: 'Rumah', roles: ['ADMIN', 'PETUGAS'] },
  { href: '/pemilahan', label: 'Pemilahan', roles: ['ADMIN', 'PETUGAS'] },
  { href: '/laporan', label: 'Laporan', roles: ['ADMIN'] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getSession();
  if (!me) redirect('/login');

  const items = NAV.filter((item) => item.roles.includes(me.role));

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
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

        <nav className="mx-auto max-w-5xl overflow-x-auto px-2 pb-1">
          <ul className="flex gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-block whitespace-nowrap rounded-lg px-3 py-2 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
