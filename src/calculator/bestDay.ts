import type { PromoRule, WeekdayName } from '../../data/schema/promo';
import { bankKey } from '../cards/aliases';
import { isExcludedDate } from '../data/normalize';
import { plainMoney } from '../format';
import { t, type Lang } from '../i18n';
import type { MessageKey } from '../i18n/es';
import { addDays, parseISODate, toISODate, weekdayName } from './dates';
import { evaluatePromo, isDateInRange, isValidWeekday } from './evaluate';

export interface BestDayCell {
  date: string;
  weekday: WeekdayName;
  /** Null when the cell must show "?" because blackout dates were not parsed. */
  savings: number | null;
  unparsed: boolean;
  best: boolean;
  today: boolean;
}

const WEEKDAY_KEYS: Record<WeekdayName, MessageKey> = {
  domingo: 'weekdaySunday',
  lunes: 'weekdayMonday',
  martes: 'weekdayTuesday',
  miércoles: 'weekdayWednesday',
  jueves: 'weekdayThursday',
  viernes: 'weekdayFriday',
  sábado: 'weekdaySaturday',
};

function otherwiseValid(date: string, rule: PromoRule): boolean {
  return isDateInRange(date, rule) && isValidWeekday(date, rule) && !isExcludedDate(date, rule);
}

/** Next 7 real dates starting at `today`, with savings for this purchase amount. */
export function bestDayWeek(rule: PromoRule, amount: number, today: string): BestDayCell[] {
  const start = parseISODate(today);
  const cells: BestDayCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = toISODate(addDays(start, i));
    const unparsed = rule.blackout_unparsed === true && otherwiseValid(date, rule);
    const savings = unparsed ? null : evaluatePromo(rule, amount, date).savings;
    cells.push({
      date,
      weekday: weekdayName(parseISODate(date)),
      savings,
      unparsed,
      best: false,
      today: date === today,
    });
  }
  const bestSavings = Math.max(0, ...cells.map((cell) => cell.savings ?? 0));
  if (bestSavings > 0 && !rule.item_scope) {
    for (const cell of cells) {
      cell.best = cell.savings === bestSavings;
    }
  }
  return cells;
}

function weekdayWord(weekday: WeekdayName, lang: Lang): string {
  const label = t(lang, WEEKDAY_KEYS[weekday]);
  return lang === 'es' ? label.toLowerCase() : label;
}

function joinDays(days: string[], lang: Lang): string {
  if (days.length === 1) return days[0];
  const last = days[days.length - 1];
  const head = days.slice(0, -1).join(', ');
  return lang === 'es' ? `${head} o ${last}` : `${head} or ${last}`;
}

export function bestDayVerdict(cells: BestDayCell[], lang: Lang, itemScope?: string | null): string {
  if (itemScope) return '';
  if (cells.some((cell) => cell.unparsed)) {
    return t(lang, 'bestDayUnparsed');
  }
  const best = cells.filter((cell) => cell.best);
  const zero = cells.find((cell) => cell.savings === 0 && !cell.today) ?? cells.find((cell) => cell.savings === 0);
  if (!best.length) return t(lang, 'bestDayNone');
  const amount = plainMoney(best[0].savings ?? 0);
  const lead =
    best.length === cells.length
      ? t(lang, 'bestDayAll', { amount })
      : t(lang, best.length === 1 ? 'bestDayOne' : 'bestDayMany', {
          days: joinDays(
            best.map((cell) => weekdayWord(cell.weekday, lang)),
            lang,
          ),
          amount,
        });
  if (!zero) return lead;
  return `${lead}\n${t(lang, 'bestDayZero', { day: weekdayWord(zero.weekday, lang) })}`;
}

export function bestDayWhy(rule: PromoRule, cells: BestDayCell[], lang: Lang): string {
  if (cells.some((cell) => cell.unparsed)) return t(lang, 'bestDayWhyUnparsed');
  if (rule.days.length > 0 && cells.some((cell) => cell.savings === 0)) {
    const days = joinDays(
      rule.days.map((day) => weekdayWord(day, lang)),
      lang,
    );
    return t(lang, 'bestDayWhyDays', { days });
  }
  if (cells.some((cell) => cell.savings === 0)) return t(lang, 'bestDayWhyZero');
  return t(lang, 'bestDayWhyAll');
}

export function weekdayAbbrev(weekday: WeekdayName, lang: Lang): string {
  return t(lang, WEEKDAY_KEYS[weekday]).slice(0, 3);
}

export function ruleForPurchase(
  rules: PromoRule[],
  purchase: { bank: string; merchant: string; category: string; promoId?: string | null },
): PromoRule | undefined {
  if (purchase.promoId) {
    const byId = rules.find((rule) => rule.id === purchase.promoId);
    if (byId) return byId;
  }
  return rules.find(
    (rule) =>
      !rule.id &&
      bankKey(rule.bank) === bankKey(purchase.bank) &&
      rule.merchant === purchase.merchant &&
      rule.category === purchase.category,
  );
}
