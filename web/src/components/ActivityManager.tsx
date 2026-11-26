'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ACTIVITY_CATEGORIES, type Role } from '@rekampilah/shared';
import { api, ApiClientError } from '@/lib/api';
import { Button, Card, EmptyState, Input } from '@/components/ui';
import { tanggal } from '@/lib/format';

export interface ActivityRow {
  id: string;
  userId: string;
  date: string;
  category: string;
  title: string;
  description: string;
  quantity: number | null;
  unit: string | null;
  evidenceUrl: string | null;
  user: { id: string; name: string; role: string };
}

const today = new Date().toISOString().slice(0, 10);

export function ActivityManager({
  activities,
  actorId,
  actorRole,
}: {
  activities: ActivityRow[];
  actorId: string;
  actorRole: Role;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    date: today,
    category: 'SOSIALISASI',
    title: '',
    description: '',
    quantity: '',
    unit: '',
    evidenceUrl: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  function startEdit(row: ActivityRow) {
    setEditingId(row.id);
    setForm({
      date: row.date,
      category: row.category,
      title: row.title,
      description: row.description,
      quantity: row.quantity === null ? '' : String(row.quantity),
      unit: row.unit ?? '',
      evidenceUrl: row.evidenceUrl ?? '',
    });
    setError('');
    setSuccess('');
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      date: today,
      category: 'SOSIALISASI',
      title: '',
      description: '',
      quantity: '',
      unit: '',
      evidenceUrl: '',
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const payload = {
        date: form.date,
        category: form.category,
        title: form.title,
        description: form.description,
        ...(form.quantity !== '' ? { quantity: Number(form.quantity) } : {}),
        unit: form.unit,
        evidenceUrl: form.evidenceUrl,
      };
      if (editingId) {
        await api.patch(`/activities/${editingId}`, payload);
        setSuccess('Kegiatan diperbarui.');
      } else {
        await api.post('/activities', payload);
        setSuccess('Kegiatan baru tersimpan.');
      }
      resetForm();
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan kegiatan');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, title: string) {
    setError('');
    setBusy(true);
    try {
      await api.delete(`/activities/${id}`);
      setSuccess(`Kegiatan "${title}" dihapus.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menghapus kegiatan');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{editingId ? 'Ubah kegiatan' : 'Catat kegiatan baru'}</h2>
          {editingId && (
            <Button variant="secondary" onClick={resetForm}>
              Batal ubah
            </Button>
          )}
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {success && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{success}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Tanggal"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
          />
          <div>
            <label className="label">Kategori</label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {ACTIVITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Judul kegiatan"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Deskripsi</label>
            <textarea
              className="input min-h-[80px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>
          <Input
            label="Jumlah / volume (opsional)"
            inputMode="numeric"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          />
          <Input
            label="Satuan (opsional, mis. orang)"
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Tautan bukti foto/dokumen (URL, opsional)"
              type="url"
              placeholder="https://..."
              value={form.evidenceUrl}
              onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })}
            />
          </div>
        </div>

        <Button type="submit" disabled={busy}>
          {busy ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Kegiatan'}
        </Button>
      </form>

      {activities.length ? (
        <ul className="space-y-3">
          {activities.map((row) => {
            const canEdit = actorRole === 'ADMIN' || row.userId === actorId;
            return (
              <li key={row.id}>
                <Card className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="badge bg-slate-100 text-slate-700">{row.category}</span>
                      <h3 className="mt-1 text-lg font-bold">{row.title}</h3>
                      <p className="text-sm text-slate-500">
                        {tanggal(row.date)} · Dicatat oleh {row.user.name}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => startEdit(row)}>
                          Ubah
                        </Button>
                        {actorRole === 'ADMIN' && (
                          <Button variant="danger" disabled={busy} onClick={() => remove(row.id, row.title)}>
                            Hapus
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  <p className="text-slate-700">{row.description}</p>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                    {row.quantity !== null && (
                      <span>
                        Volume: {row.quantity} {row.unit ?? ''}
                      </span>
                    )}
                    {row.evidenceUrl && (
                      <a
                        href={row.evidenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand-700 underline"
                      >
                        Lihat tautan bukti ↗
                      </a>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <EmptyState title="Belum ada log kegiatan pada filter ini." />
        </Card>
      )}
    </div>
  );
}
