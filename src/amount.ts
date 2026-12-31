export const MAX_PURCHASE_AMOUNT = 100_000;

export type AmountParse =
  | { ok: true; value: number }
  | { ok: false; reason: 'invalid' | 'not_positive' | 'too_large' };

/** Parse a typed purchase amount. Does not flip a minus sign or drop it. */
export function parsePurchaseAmount(raw: string): AmountParse {
  const text = raw.trim().replace(/,/g, '');
  if (!text || text === '-' || text === '.' || text === '-.') return { ok: false, reason: 'invalid' };
  if (!/^-?\d+(\.\d+)?$/.test(text) && !/^-?\.\d+$/.test(text)) return { ok: false, reason: 'invalid' };
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return { ok: false, reason: 'invalid' };
  if (parsed <= 0) return { ok: false, reason: 'not_positive' };
  const rounded = Math.round(parsed * 100) / 100;
  if (rounded > MAX_PURCHASE_AMOUNT) return { ok: false, reason: 'too_large' };
  if (rounded <= 0) return { ok: false, reason: 'not_positive' };
  return { ok: true, value: rounded };
}
