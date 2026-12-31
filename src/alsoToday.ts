export interface AlsoTodayItem {
  merchant: string;
  savings: number;
  /** Stable promo id when present. Falls back to the merchant name. */
  dedupeKey?: string;
}

function keyOf(item: AlsoTodayItem): string {
  return item.dedupeKey || item.merchant;
}

/** Dedupe by promo id when present, otherwise by merchant. Keep the highest savings, at most `limit` items. */
export function alsoTodayPreview(items: AlsoTodayItem[], limit = 3): { shown: AlsoTodayItem[]; more: number } {
  const best = new Map<string, AlsoTodayItem>();
  for (const item of items) {
    const key = keyOf(item);
    const current = best.get(key);
    if (!current || item.savings > current.savings) best.set(key, item);
  }
  const ranked = [...best.values()].sort(
    (left, right) => right.savings - left.savings || left.merchant.localeCompare(right.merchant, 'es'),
  );
  return {
    shown: ranked.slice(0, limit),
    more: Math.max(0, ranked.length - limit),
  };
}
