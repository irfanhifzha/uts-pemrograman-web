/** Estimasi nilai (rupiah) dari berat gram dan harga per kg. Bukan saldo. */
export function estimateRupiah(gram: number, pricePerKg: number): number {
  return Math.round((gram * pricePerKg) / 1000);
}
