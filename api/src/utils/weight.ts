export function kgToGram(kg: number): number {
  return Math.round(kg * 1000);
}

export function gramToKg(gram: bigint | number): string {
  return (Number(gram) / 1000).toFixed(2);
}

export function toNumber(value: bigint | number): number {
  return typeof value === 'bigint' ? Number(value) : value;
}
