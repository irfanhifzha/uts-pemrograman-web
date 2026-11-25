const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function durationToMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) throw new Error(`Durasi tidak valid: ${value}`);
  const amount = Number(match[1]);
  const unit = match[2] as string;
  return amount * UNIT_MS[unit]!;
}
