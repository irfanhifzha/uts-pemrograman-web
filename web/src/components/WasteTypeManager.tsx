'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WASTE_CATEGORIES } from '@rekampilah/shared';
import { api, ApiClientError } from '@/lib/api';
import { rupiah, tanggal } from '@/lib/format';
import { Badge, Button, Card, EmptyState, Input, Table } from '@/components/ui';

export interface WasteTypeRow {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
  isActive: boolean;
  activePrice: { pricePerKg: number; effectiveFrom: string } | null;
}

interface PriceHistoryRow {
  id: string;
  pricePerKg: number;
  effectiveFrom: string;
}

const today = new Date().toISOString().slice(0, 10);

export function WasteTypeManager({
  types,
  canManage,
}: {
  types: WasteTypeRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'PLASTIK',
    description: '',
  });
  const [selectedForPrice, setSelectedForPrice] = useState<WasteTypeRow | null>(null);
  const [prices, setPrices] = useState<PriceHistoryRow[]>([]);
  const [priceForm, setPriceForm] = useState({ pricePerKg: '', effectiveFrom: today });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  function startEdit(row: WasteTypeRow) {
    setEditingId(row.id);
    setForm({
      code: row.code,
      name: row.name,
      category: row.category,
      description: row.description ?? '',
    });
    setError('');
    setSuccess('');
  }

  function resetForm() {
    setEditingId(null);
    setForm({ code: '', name: '', category: 'PLASTIK', description: '' });
  }

  async function saveType(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      if (editingId) {
        await api.patch(`/waste-types/${editingId}`, form);
        setSuccess('Jenis sampah diperbarui.');
      } else {
        await api.post('/waste-types', form);
        setSuccess('Jenis sampah baru ditambahkan.');
      }
      resetForm();
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan jenis sampah');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: WasteTypeRow) {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.patch(`/waste-types/${row.id}`, { isActive: !row.isActive });
      setSuccess(`${row.name} sekarang ${!row.isActive ? 'aktif' : 'nonaktif'}.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal mengubah status');
    } finally {
      setBusy(false);
    }
  }

  async function openPrices(row: WasteTypeRow) {
    setSelectedForPrice(row);
    setError('');
    setSuccess('');
    try {
      const res = await api.get<{ data: PriceHistoryRow[] }>(`/waste-types/${row.id}/prices`);
      setPrices(res.data ?? []);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal memuat riwayat harga');
    }
  }

  async function savePrice(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedForPrice) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.post(`/waste-types/${selectedForPrice.id}/prices`, {
        pricePerKg: Number(priceForm.pricePerKg),
        effectiveFrom: priceForm.effectiveFrom,
      });
      setSuccess(`Harga baru untuk ${selectedForPrice.name} tersimpan.`);
      setPriceForm({ pricePerKg: '', effectiveFrom: today });
      await openPrices(selectedForPrice);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menambahkan harga');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
      {success && <p className="rounded-xl bg-green-50 p-4 text-green-800">{success}</p>}

      {canManage && (
        <form onSubmit={saveType} className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">
              {editingId ? 'Ubah jenis sampah' : 'Tambah jenis sampah'}
            </h2>
            {editingId && (
              <Button variant="secondary" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Kode (huruf besar, mis. PET)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            required
          />
          <Input
            label="Nama jenis"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div>
            <label className="label">Kategori</label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {WASTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Keterangan (opsional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

          <Button type="submit" disabled={busy}>
            {busy ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah Jenis'}
          </Button>
        </form>
      )}

      <Card>
        <h2 className="mb-3 text-xl font-bold">Daftar jenis sampah</h2>
        {types.length ? (
          <Table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama</th>
                <th>Kategori</th>
                <th>Harga aktif</th>
                <th>Status</th>
                {canManage && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {types.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-sm">{row.code}</td>
                  <td className="font-semibold">
                    <Link href={`/jenis-sampah/${row.id}`} className="text-brand-700 underline">
                      {row.name}
                    </Link>
                  </td>
                  <td>{row.category}</td>
                  <td>
                    {row.activePrice ? (
                      <>
                        {rupiah(row.activePrice.pricePerKg)}/kg
                        <span className="block text-xs text-slate-500">
                          Mulai {tanggal(row.activePrice.effectiveFrom)}
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-700">Belum diatur</span>
                    )}
                  </td>
                  <td>
                    <Badge
                      status={row.isActive ? 'CONFIRMED' : 'VOID'}
                      label={row.isActive ? 'Aktif' : 'Nonaktif'}
                    />
                  </td>
                  {canManage && (
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          className="min-h-[40px] px-3 py-1 text-sm"
                          onClick={() => openPrices(row)}
                        >
                          Harga
                        </Button>
                        <Button
                          variant="secondary"
                          className="min-h-[40px] px-3 py-1 text-sm"
                          onClick={() => startEdit(row)}
                        >
                          Ubah
                        </Button>
                        <Button
                          variant={row.isActive ? 'danger' : 'secondary'}
                          className="min-h-[40px] px-3 py-1 text-sm"
                          disabled={busy}
                          onClick={() => toggleActive(row)}
                        >
                          {row.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="Belum ada jenis sampah." />
        )}
      </Card>

      {selectedForPrice && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">
              Riwayat & tambah harga acuan: {selectedForPrice.name}
            </h2>
            <Button variant="secondary" onClick={() => setSelectedForPrice(null)}>
              Tutup
            </Button>
          </div>

          <form onSubmit={savePrice} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              label="Harga acuan (Rp/kg)"
              inputMode="numeric"
              value={priceForm.pricePerKg}
              onChange={(e) => setPriceForm({ ...priceForm, pricePerKg: e.target.value })}
              placeholder="4500"
              required
            />
            <Input
              label="Berlaku mulai"
              type="date"
              value={priceForm.effectiveFrom}
              onChange={(e) => setPriceForm({ ...priceForm, effectiveFrom: e.target.value })}
              required
            />
            <div className="flex items-end">
              <Button type="submit" disabled={busy}>
                Tambah Harga
              </Button>
            </div>
          </form>

          {prices.length ? (
            <Table>
              <thead>
                <tr>
                  <th>Berlaku mulai</th>
                  <th>Harga acuan per kg</th>
                </tr>
              </thead>
              <tbody>
                {prices.map((price) => (
                  <tr key={price.id}>
                    <td>{tanggal(price.effectiveFrom)}</td>
                    <td className="font-semibold">{rupiah(price.pricePerKg)}/kg</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Belum ada riwayat harga untuk jenis ini." />
          )}
        </Card>
      )}
    </div>
  );
}
