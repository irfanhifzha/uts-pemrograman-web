'use client';

import { useEffect, useMemo, useState } from 'react';

interface Nasabah {
  id: string;
  name: string;
  memberCode: string | null;
  rt: string | null;
}

interface WasteType {
  id: string;
  name: string;
  code: string;
  activePrice: { pricePerKg: number } | null;
}

interface Item {
  wasteTypeId: string;
  weightKg: string;
}

export default function SetoranBaruPage() {
  const [query, setQuery] = useState('');
  const [nasabahList, setNasabahList] = useState<Nasabah[]>([]);
  const [nasabah, setNasabah] = useState<Nasabah | null>(null);
  const [types, setTypes] = useState<WasteType[]>([]);
  const [items, setItems] = useState<Item[]>([{ wasteTypeId: '', weightKg: '' }]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/v1/waste-types?isActive=true&limit=100', { credentials: 'include' })
      .then((res) => res.json())
      .then((body) => setTypes(body.data ?? []))
      .catch(() => setError('Gagal memuat jenis sampah'));
  }, []);

  useEffect(() => {
    if (nasabah || query.trim().length < 2) {
      setNasabahList([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/v1/users?role=NASABAH&status=ACTIVE&q=${encodeURIComponent(query)}&limit=8`, {
        credentials: 'include',
      })
        .then((res) => res.json())
        .then((body) => setNasabahList(body.data ?? []))
        .catch(() => setNasabahList([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, nasabah]);

  const totals = useMemo(() => {
    let weight = 0;
    let value = 0;
    for (const item of items) {
      const type = types.find((row) => row.id === item.wasteTypeId);
      const kg = Number(item.weightKg.replace(',', '.'));
      if (!type || !Number.isFinite(kg) || kg <= 0) continue;
      const gram = Math.round(kg * 1000);
      weight += gram;
      value += Math.round((gram * (type.activePrice?.pricePerKg ?? 0)) / 1000);
    }
    return { weight, value };
  }, [items, types]);

  function updateItem(index: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!nasabah) {
      setError('Pilih nasabah terlebih dahulu');
      return;
    }

    const payload = items
      .filter((item) => item.wasteTypeId && item.weightKg)
      .map((item) => ({
        wasteTypeId: item.wasteTypeId,
        weightKg: Number(item.weightKg.replace(',', '.')),
      }));

    if (payload.length === 0) {
      setError('Isi minimal satu jenis sampah dengan beratnya');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/deposits', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nasabahId: nasabah.id, items: payload }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? 'Gagal menyimpan setoran');
        return;
      }
      setSuccess(
        `Setoran ${body.data.code} tersimpan: ${body.data.totalWeightKg} kg. Saldo ${nasabah.name} sekarang ${body.data.balanceAfterKg} kg.`,
      );
      setItems([{ wasteTypeId: '', weightKg: '' }]);
      setNasabah(null);
      setQuery('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Catat Setoran</h1>

      {success && <p className="rounded-xl bg-green-50 p-4 text-green-800">{success}</p>}
      {error && <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}

      <form onSubmit={submit} className="space-y-5">
        <section className="card">
          <h2 className="mb-3 text-xl font-bold">1. Pilih nasabah</h2>

          {nasabah ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 p-4">
              <div>
                <p className="font-semibold">{nasabah.name}</p>
                <p className="text-sm text-slate-600">{nasabah.memberCode} · RT {nasabah.rt ?? '-'}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setNasabah(null)}>
                Ganti
              </button>
            </div>
          ) : (
            <div>
              <label className="label">Cari nama atau nomor anggota</label>
              <input
                className="input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Contoh: Siti atau BS-2026-0001"
              />
              {nasabahList.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {nasabahList.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="w-full px-4 py-3 text-left hover:bg-slate-50"
                        onClick={() => {
                          setNasabah(row);
                          setNasabahList([]);
                        }}
                      >
                        <span className="font-semibold">{row.name}</span>
                        <span className="block text-sm text-slate-500">{row.memberCode}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="card space-y-3">
          <h2 className="text-xl font-bold">2. Jenis dan berat</h2>

          {items.map((item, index) => {
            const type = types.find((row) => row.id === item.wasteTypeId);
            return (
              <div key={index} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
                <div>
                  <label className="label">Jenis sampah</label>
                  <select
                    className="input"
                    value={item.wasteTypeId}
                    onChange={(event) => updateItem(index, { wasteTypeId: event.target.value })}
                  >
                    <option value="">Pilih jenis</option>
                    {types.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name} {row.activePrice ? `(Rp${row.activePrice.pricePerKg}/kg)` : '(harga belum ada)'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Berat (kg)</label>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={item.weightKg}
                    onChange={(event) => updateItem(index, { weightKg: event.target.value })}
                    placeholder="2,5"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                    disabled={items.length === 1}
                  >
                    Hapus
                  </button>
                </div>
                {type && <p className="text-sm text-slate-500 sm:col-span-3">Harga acuan: Rp{type.activePrice?.pricePerKg ?? 0}/kg</p>}
              </div>
            );
          })}

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setItems((prev) => [...prev, { wasteTypeId: '', weightKg: '' }])}
            disabled={items.length >= 20}
          >
            + Tambah jenis
          </button>
        </section>

        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-slate-600">Total berat</p>
              <p className="text-3xl font-bold text-brand-700">{(totals.weight / 1000).toFixed(2)} kg</p>
              <p className="text-slate-500">Estimasi nilai Rp{totals.value.toLocaleString('id-ID')}</p>
            </div>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Setoran'}
            </button>
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Yang masuk saldo adalah berat (kg). Rupiah hanya estimasi.
          </p>
        </section>
      </form>
    </div>
  );
}
