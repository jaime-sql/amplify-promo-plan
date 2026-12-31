export interface AlsoTodayItem {
  merchant: string;
  savings: number;
}

/** Dedupe by merchant, keep the highest savings, and return at most `limit` items. */
export function alsoTodayPreview(items: AlsoTodayItem[], limit = 3): { shown: AlsoTodayItem[]; more: number } {
  const best = new Map<string, number>();
  for (const item of items) {
    const current = best.get(item.merchant);
    if (current == null || item.savings > current) best.set(item.merchant, item.savings);
  }
  const ranked = [...best.entries()]
    .map(([merchant, savings]) => ({ merchant, savings }))
    .sort((left, right) => right.savings - left.savings || left.merchant.localeCompare(right.merchant, 'es'));
  return {
    shown: ranked.slice(0, limit),
    more: Math.max(0, ranked.length - limit),
  };
}
