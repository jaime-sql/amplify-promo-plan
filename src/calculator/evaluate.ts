import type { PromoRule } from '../../data/schema/promo';
import { compareISODate, parseISODate, weekdayName } from './dates';
import { percentOf, roundCents } from './money';
import type { EvaluatedPromo, LimitingCondition } from './types';

export function isDateInRange(date: string, rule: PromoRule): boolean {
  return compareISODate(date, rule.valid_from) >= 0 && compareISODate(date, rule.valid_to) <= 0;
}

export function isValidWeekday(date: string, rule: PromoRule): boolean {
  if (!rule.days.length) return true;
  return rule.days.includes(weekdayName(parseISODate(date)));
}

const CAP_PERIOD_LABEL: Record<string, string> = {
  transaction: 'por compra',
  day: 'por día',
  week: 'por semana',
  month: 'por mes',
  promo: 'por promoción',
};

export function capPeriodOf(rule: PromoRule): NonNullable<PromoRule['cap_period']> | null {
  if (rule.cap == null) return null;
  return rule.cap_period ?? 'transaction';
}

export function finePrintFor(rule: PromoRule): string[] {
  const lines = [`${rule.percent}% de descuento`];
  if (rule.cap != null) {
    const period = capPeriodOf(rule);
    const label = period ? CAP_PERIOD_LABEL[period] : '';
    lines.push(`tope $${formatPlain(rule.cap)}${label ? ` ${label}` : ''}`);
  }
  if (rule.minimum != null) lines.push(`compra mínima $${formatPlain(rule.minimum)}`);
  if (rule.days.length === 1) lines.push(`solo el ${rule.days[0]}`);
  else if (rule.days.length > 1) lines.push(`solo ${rule.days.join(', ')}`);
  if (rule.exclusions.length) lines.push(`exclusiones: ${rule.exclusions.join(' · ')}`);
  return lines;
}

function formatPlain(n: number): string {
  const r = roundCents(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(2);
}

export function evaluatePromo(
  rule: PromoRule,
  amount: number,
  date: string,
  remainingCap?: number | null,
): EvaluatedPromo {
  const safeAmount = roundCents(Math.max(0, amount));
  const rawSavings = percentOf(safeAmount, rule.percent);
  const finePrint = finePrintFor(rule);

  if (!isDateInRange(date, rule) || !isValidWeekday(date, rule)) {
    return {
      rule,
      date,
      amount: safeAmount,
      rawSavings,
      savings: 0,
      uncappedSavings: 0,
      limitingCondition: 'wrong_day',
      priorStep: rule.prior_step,
      finePrint,
      applies: false,
    };
  }

  if (rule.minimum != null && safeAmount < rule.minimum) {
    return {
      rule,
      date,
      amount: safeAmount,
      rawSavings,
      savings: 0,
      uncappedSavings: 0,
      limitingCondition: 'minimum',
      priorStep: rule.prior_step,
      finePrint,
      applies: true,
    };
  }

  let savings = rawSavings;
  let limitingCondition: LimitingCondition = 'none';
  const capLimit = remainingCap === undefined ? rule.cap : remainingCap;
  if (capLimit != null && rawSavings > capLimit) {
    savings = roundCents(Math.max(0, capLimit));
    limitingCondition = 'cap';
  }

  return {
    rule,
    date,
    amount: safeAmount,
    rawSavings,
    savings,
    uncappedSavings: rawSavings,
    limitingCondition,
    priorStep: rule.prior_step,
    finePrint,
    applies: true,
  };
}

export function cardKey(bank: string, product: string): string {
  return `${bank}::${product}`;
}

export function purchaseId(date: string, category: string, merchant: string): string {
  return `${date}|${category}|${merchant}`;
}
