'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { Button, Input } from '@/components/ui';

export interface HouseholdInitial {
  id: string;
  headName: string;
  memberCount: number;
  address: string;
  rt: string;
  rw: string;
  kelurahan: string;
  note?: string | null;
}

export function HouseholdForm({ initial }: { initial?: HouseholdInitial }) {
  const router = useRouter();
  const [form, setForm] = useState({
    headName: initial?.headName ?? '',
    memberCount: String(initial?.memberCount ?? 1),
    address: initial?.address ?? '',
    rt: initial?.rt ?? '',
    rw: initial?.rw ?? '07',
    kelurahan: initial?.kelurahan ?? 'Cipamokalan',
    note: initial?.note ?? '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const payload = { ...form, memberCount: Number(form.memberCount) };
      if (initial) {
        await api.patch(`/households/${initial.id}`, payload);
        setSuccess('Data rumah berhasil diperbarui.');
      } else {
        await api.post('/households', payload);
        setForm({
          headName: '',
          memberCount: '1',
          address: '',
          rt: '',
          rw: '07',
          kelurahan: 'Cipamokalan',
          note: '',
        });
        setSuccess('Data rumah berhasil ditambahkan.');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan data rumah');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <h2 className="text-xl font-bold">{initial ? 'Ubah data rumah' : 'Tambah rumah'}</h2>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{success}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Nama kepala keluarga"
          value={form.headName}
          onChange={(e) => setForm({ ...form, headName: e.target.value })}
          required
        />
        <Input
          label="Jumlah anggota"
          inputMode="numeric"
          value={form.memberCount}
          onChange={(e) => setForm({ ...form, memberCount: e.target.value })}
          required
        />
        <div className="sm:col-span-2">
          <Input
            label="Alamat"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            required
          />
        </div>
        <Input
          label="RT"
          placeholder="03"
          value={form.rt}
          onChange={(e) => setForm({ ...form, rt: e.target.value })}
          required
        />
        <Input
          label="RW"
          value={form.rw}
          onChange={(e) => setForm({ ...form, rw: e.target.value })}
          required
        />
        <Input
          label="Kelurahan"
          value={form.kelurahan}
          onChange={(e) => setForm({ ...form, kelurahan: e.target.value })}
          required
        />
        <Input
          label="Catatan (opsional)"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
        />
      </div>

      <Button type="submit" disabled={loading}>
        {loading ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Rumah'}
      </Button>
    </form>
  );
}
