'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { api, ApiClientError } from '@/lib/api';
import { Button, WeightInput } from '@/components/ui';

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
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ id: string; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get<{ data: WasteType[] }>('/waste-types?isActive=true&limit=100')
      .then((body) => setTypes(body.data ?? []))
      .catch(() => setError('Gagal memuat jenis sampah'));
  }, []);

  useEffect(() => {
    if (nasabah || query.trim().length < 2) {
      setNasabahList([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get<{ data: Nasabah[] }>(
          `/users?role=NASABAH&status=ACTIVE&q=${encodeURIComponent(query)}&limit=8`,
        )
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
    setConfirming(false);
  }

  function validateBeforeConfirm() {
    setError('');
    setSuccess(null);

    if (!nasabah) {
      setError('Pilih nasabah terlebih dahulu');
      return null;
    }

    const payload = items
      .filter((item) => item.wasteTypeId || item.weightKg)
      .map((item) => ({
        wasteTypeId: item.wasteTypeId,
        weightKg: Number(item.weightKg.replace(',', '.')),
      }));

    if (payload.length === 0 || payload.some((item) => !item.wasteTypeId || !Number.isFinite(item.weightKg) || item.weightKg < 0.1)) {
      setError('Isi jenis sampah dan berat minimal 0,1 kg untuk setiap baris');
      return null;
    }

    if (new Set(payload.map((i) => i.wasteTypeId)).size !== payload.length) {
      setError('Jenis sampah tidak boleh duplikat dalam satu setoran');
      return null;
    }

    return payload;
  }

  async function saveDeposit() {
    const payload = validateBeforeConfirm();
    if (!payload || !nasabah) return;

    setLoading(true);
    try {
      const body = await api.post<{
        data: { id: string; code: string; totalWeightKg: string; balanceAfterKg: string };
      }>('/deposits', { nasabahId: nasabah.id, items: payload });

      setSuccess({
        id: body.data.id,
        text: `Setoran ${body.data.code} tersimpan: ${body.data.totalWeightKg} kg. Saldo ${nasabah.name} sekarang ${body.data.balanceAfterKg} kg.`,
      });
      setConfirming(false);
      setItems([{ wasteTypeId: '', weightKg: '' }]);
      setNasabah(null);
      setQuery('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan setoran');
      setConfirming(false);
    } finally {
      setLoading(false);
    }
  }

  function handleReview(event: React.FormEvent) {
    event.preventDefault();
    if (validateBeforeConfirm()) {
      setConfirming(true);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Catat Setoran</h1>

      {success && (
        <div className="rounded-xl bg-green-50 p-4 text-green-800">
          <p>{success.text}</p>
          <Link href={`/setoran/${success.id}`} className="mt-1 inline-block font-semibold underline">
            Lihat rincian setoran
          </Link>
        </div>
      )}
      {error && <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}

      <form onSubmit={handleReview} className="space-y-5">
        <section className="card">
          <h2 className="mb-3 text-xl font-bold">1. Pilih nasabah</h2>

          {nasabah ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 p-4">
              <div>
                <p className="font-semibold">{nasabah.name}</p>
                <p className="text-sm text-slate-600">{nasabah.memberCode} · RT {nasabah.rt ?? '-'}</p>
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  setNasabah(null);
                  setConfirming(false);
                }}
              >
                Ganti
              </Button>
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

        <section className="card space-y-4">
          <h2 className="text-xl font-bold">2. Jenis dan berat</h2>

          {items.map((item, index) => {
            const type = types.find((row) => row.id === item.wasteTypeId);
            const kgNum = Number(item.weightKg.replace(',', '.'));
            const itemEst =
              type && Number.isFinite(kgNum) && kgNum > 0
                ? Math.round((Math.round(kgNum * 1000) * (type.activePrice?.pricePerKg ?? 0)) / 1000)
                : 0;

            return (
              <div key={index} className="space-y-2 rounded-xl border border-slate-100 p-3">
                <div className="grid gap-3 sm:grid-cols-[1.5fr_1.5fr_auto]">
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

                  <WeightInput
                    label="Berat (kg)"
                    value={item.weightKg}
                    min={0.1}
                    max={500}
                    placeholder="2,5"
                    onChange={(val) => updateItem(index, { weightKg: val })}
                  />

                  <div className="flex items-end">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setItems((prev) => prev.filter((_, i) => i !== index));
                        setConfirming(false);
                      }}
                      disabled={items.length === 1}
                    >
                      Hapus
                    </Button>
                  </div>
                </div>
                {type && (
                  <p className="text-sm text-slate-500">
                    Harga acuan: Rp{(type.activePrice?.pricePerKg ?? 0).toLocaleString('id-ID')}/kg · Estimasi subtotal: Rp{itemEst.toLocaleString('id-ID')}
                  </p>
                )}
              </div>
            );
          })}

          <Button
            variant="secondary"
            onClick={() => setItems((prev) => [...prev, { wasteTypeId: '', weightKg: '' }])}
            disabled={items.length >= 20}
          >
            + Tambah jenis
          </Button>
        </section>

        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-slate-600">Total berat</p>
              <p className="text-3xl font-bold text-brand-700">{(totals.weight / 1000).toFixed(2)} kg</p>
              <p className="text-slate-500">Estimasi nilai Rp{totals.value.toLocaleString('id-ID')}</p>
            </div>
            {!confirming && (
              <Button type="submit" disabled={loading}>
                Periksa & Simpan Setoran
              </Button>
            )}
          </div>

          {confirming && nasabah && (
            <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
              <p className="font-semibold text-brand-900">
                Apakah Anda yakin mencatat setoran untuk {nasabah.name} ({nasabah.memberCode ?? '-'}) dengan total berat {(totals.weight / 1000).toFixed(2)} kg dan estimasi nilai Rp{totals.value.toLocaleString('id-ID')}? Saldo berat nasabah akan bertambah {(totals.weight / 1000).toFixed(2)} kg.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={saveDeposit} disabled={loading}>
                  {loading ? 'Menyimpan...' : 'Ya, Simpan Setoran'}
                </Button>
                <Button variant="secondary" onClick={() => setConfirming(false)} disabled={loading}>
                  Periksa Kembali
                </Button>
              </div>
            </div>
          )}

          <p className="text-sm text-slate-500">
            Yang masuk saldo adalah berat (kg). Rupiah hanya estimasi.
          </p>
        </section>
      </form>
    </div>
  );
}
