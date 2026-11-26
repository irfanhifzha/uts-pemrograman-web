import Link from 'next/link';
import { apiGetList, requireRole } from '@/lib/auth';
import { kg } from '@/lib/format';
import { Badge, Card, EmptyState, Pagination, Table } from '@/components/ui';
import { UserStatusButton } from '@/components/UserStatusButton';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'PETUGAS' | 'NASABAH';
  status: 'ACTIVE' | 'INACTIVE';
  memberCode: string | null;
  rt: string | null;
  rw: string | null;
  balanceGram: number;
}

export default async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }>;
}) {
  const me = await requireRole(['ADMIN']);

  const params = await searchParams;
  const page = Number(params.page ?? 1);
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (params.q) query.set('q', params.q);
  if (params.role) query.set('role', params.role);
  if (params.status) query.set('status', params.status);

  const users = await apiGetList<UserRow>(`/users?${query.toString()}`);
  const meta = users?.meta as { page: number; totalPages: number } | undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Kelola Pengguna</h1>
        <p className="text-slate-600">Daftar admin, petugas, dan nasabah bank sampah.</p>
      </div>

      <form className="card grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" method="get">
        <input
          name="q"
          className="input"
          defaultValue={params.q ?? ''}
          placeholder="Cari nama, email, atau nomor anggota..."
        />
        <select name="role" defaultValue={params.role ?? ''} className="input">
          <option value="">Semua peran</option>
          <option value="NASABAH">NASABAH</option>
          <option value="PETUGAS">PETUGAS</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <select name="status" defaultValue={params.status ?? ''} className="input">
          <option value="">Semua status</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          {(params.q || params.role || params.status) && (
            <Link href="/pengguna" className="btn-secondary">
              Reset
            </Link>
          )}
        </div>
      </form>

      <Card>
        {users?.data.length ? (
          <Table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Peran</th>
                <th>Saldo</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((row) => (
                <tr key={row.id}>
                  <td>
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-sm text-slate-500">
                      {row.email} {row.memberCode ? `· ${row.memberCode}` : ''}
                    </p>
                  </td>
                  <td>{row.role}</td>
                  <td>{row.role === 'NASABAH' ? kg((row.balanceGram / 1000).toFixed(2)) : '-'}</td>
                  <td>
                    <Badge
                      status={row.status === 'ACTIVE' ? 'CONFIRMED' : 'VOID'}
                      label={row.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                    />
                  </td>
                  <td>
                    <UserStatusButton
                      userId={row.id}
                      currentStatus={row.status}
                      isSelf={row.id === me.id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Tidak ada pengguna yang cocok." />
        )}

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            buildHref={(target) => {
              const p = new URLSearchParams({ page: String(target) });
              if (params.q) p.set('q', params.q);
              if (params.role) p.set('role', params.role);
              if (params.status) p.set('status', params.status);
              return `/pengguna?${p.toString()}`;
            }}
          />
        )}
      </Card>
    </div>
  );
}
