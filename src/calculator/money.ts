/** Round half-up to cents. Deterministic for calculator output. */
export function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function percentOf(amount: number, percent: number): number {
  return roundCents(amount * (percent / 100));
}
