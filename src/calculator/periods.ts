import type { CapPeriod } from '../../data/schema/promo';
import { addDays, parseISODate, toISODate } from './dates';

export function capPeriodKey(period: CapPeriod | null | undefined, date: string): string | null {
  if (!period || period === 'transaction') return null;
  if (period === 'day') return date;
  if (period === 'month') return date.slice(0, 7);
  if (period === 'promo' || period === 'card') return period;
  const parsed = parseISODate(date);
  const weekday = parsed.getDay();
  const iso = weekday === 0 ? 7 : weekday;
  return toISODate(addDays(parsed, 1 - iso));
}
