'use client';

import { cn } from '@/lib/cn';

interface WeightInputProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
}

export function WeightInput({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = 500,
  step = 0.1,
  placeholder = '0,0',
  error,
  disabled,
}: WeightInputProps) {
  function adjust(delta: number) {
    const current = Number(value.replace(',', '.'));
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.min(max, Math.max(min, Math.round((base + delta) * 100) / 100));
    onChange(next.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1'));
  }

  return (
    <div>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          className="btn-secondary px-3 text-base"
          onClick={() => adjust(-step)}
          disabled={disabled}
          aria-label="Kurangi 0,1 kg"
        >
          −0,1
        </button>
        <div className="relative flex-1">
          <input
            id={id}
            className={cn('input pr-12', error && 'border-red-500')}
            inputMode="decimal"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            disabled={disabled}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
            kg
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary px-3 text-base"
          onClick={() => adjust(step)}
          disabled={disabled}
          aria-label="Tambah 0,1 kg"
        >
          +0,1
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
