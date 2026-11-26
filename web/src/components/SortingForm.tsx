'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { Button, WeightInput } from '@/components/ui';

export interface SortingHouseholdOption {
  id: string;
  headName: string;
  rt: string;
  filled: boolean;
  existing?: {
    isSorting: boolean;
    organicKg: string;
    inorganicKg: string;
    residueKg: string;
  } | null;
}

interface Props {
  households: SortingHouseholdOption[];
  defaultPeriod: string;
  initialHouseholdId?: string;
}

export function SortingForm({ households, defaultPeriod, initialHouseholdId }: Props) {
  const router = useRouter();
  const firstUnfilled = households.find((h) => !h.filled)?.id ?? households[0]?.id ?? '';
  const startId = initialHouseholdId && households.some((h) => h.id === initialHouseholdId)
    ? initialHouseholdId
    : firstUnfilled;

  const [householdId, setHouseholdId] = useState(startId);
  const [period, setPeriod] = useState(defaultPeriod);
  const [isSorting, setIsSorting] = useState(true);
  const [organicKg, setOrganicKg] = useState('');
  const [inorganicKg, setInorganicKg] = useState('');
  const [residueKg, setResidueKg] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const selected = households.find((h) => h.id === householdId);
    if (selected?.existing) {
      setIsSorting(selected.existing.isSorting);
      setOrganicKg(selected.existing.organicKg);
      setInorganicKg(selected.existing.inorganicKg);
      setResidueKg(selected.existing.residueKg);
    } else {
      setIsSorting(true);
      setOrganicKg('');
      setInorganicKg('');
      setResidueKg('');
    }
  }, [householdId, households]);

  useEffect(() => {
    setPeriod(defaultPeriod);
  }, [defaultPeriod]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const body = await api.put<{ data: { period: string; totalKg: string } }>('/sorting-records', {
        householdId,
        period,
        isSorting,
        organicKg: Number(organicKg.replace(',', '.') || 0),
        inorganicKg: Number(inorganicKg.replace(',', '.') || 0),
        residueKg: Number(residueKg.replace(',', '.') || 0),
      });

      const currentIndex = households.findIndex((h) => h.id === householdId);
      const nextUnfilled =
        households.slice(currentIndex + 1).find((h) => !h.filled) ??
        households.find((h) => !h.filled && h.id !== householdId);

      setSuccess(`Catatan ${body.data.period} tersimpan (${body.data.totalKg} kg).`);
      if (nextUnfilled) {
        setHouseholdId(nextUnfilled.id);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan catatan');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form id="form-pemilahan" onSubmit={submit} className="card space-y-4">
      <h2 className="text-xl font-bold">Catat pemilahan bulanan</h2>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{success}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Rumah</label>
          <select
            className="input"
            value={householdId}
            onChange={(e) => setHouseholdId(e.target.value)}
            required
          >
            <option value="">Pilih rumah</option>
            {households.map((row) => (
              <option key={row.id} value={row.id}>
                {row.headName} (RT {row.rt}) {row.filled ? '✓' : '— belum'}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Periode</label>
          <input
            type="month"
            className="input"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            required
          />
        </div>
      </div>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          className="h-6 w-6"
          checked={isSorting}
          onChange={(e) => setIsSorting(e.target.checked)}
        />
        <span className="font-semibold">Rumah ini sudah memilah</span>
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <WeightInput
          label="Organik (kg)"
          value={organicKg}
          min={0}
          max={500}
          placeholder="29,08"
          onChange={setOrganicKg}
        />
        <WeightInput
          label="Anorganik (kg)"
          value={inorganicKg}
          min={0}
          max={500}
          placeholder="25,56"
          onChange={setInorganicKg}
        />
        <WeightInput
          label="Residu (kg)"
          value={residueKg}
          min={0}
          max={500}
          placeholder="16,57"
          onChange={setResidueKg}
        />
      </div>

      <Button type="submit" disabled={loading || !householdId}>
        {loading ? 'Menyimpan...' : 'Simpan & Lanjut'}
      </Button>
    </form>
  );
}
