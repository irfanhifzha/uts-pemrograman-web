function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

export function todayRange(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export function documentCode(prefix: 'DEP' | 'PU', sequence: number, now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = pad(now.getUTCMonth() + 1, 2);
  const d = pad(now.getUTCDate(), 2);
  return `${prefix}-${y}${m}${d}-${pad(sequence, 4)}`;
}
