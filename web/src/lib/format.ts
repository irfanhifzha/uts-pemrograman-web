export function rupiah(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function kg(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(amount)} kg`;
}

export function tanggal(value: string | Date | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Menunggu',
  APPROVED: 'Disetujui',
  COMPLETED: 'Selesai',
  REJECTED: 'Ditolak',
  CANCELED: 'Dibatalkan',
  CONFIRMED: 'Tercatat',
  VOID: 'Dibatalkan',
};

export const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CANCELED: 'bg-slate-200 text-slate-700',
  CONFIRMED: 'bg-green-100 text-green-800',
  VOID: 'bg-red-100 text-red-800',
};
