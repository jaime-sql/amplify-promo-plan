import type { PromoCap, PromoRule } from '../../data/schema/promo';
import { capsOf, isExcludedDate } from '../data/normalize';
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
  card: 'por tarjeta',
};

export function finePrintFor(rule: PromoRule): string[] {
  const lines = [`${rule.percent}% de descuento`];
  for (const cap of capsOf(rule)) {
    const label = CAP_PERIOD_LABEL[cap.period] ?? '';
    lines.push(`tope $${formatPlain(cap.amount)}${label ? ` ${label}` : ''}`);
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

export function tightestCapAmount(caps: PromoCap[]): number | null {
  if (!caps.length) return null;
  return roundCents(Math.min(...caps.map((cap) => cap.amount)));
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
  const caps = capsOf(rule);

  if (!isDateInRange(date, rule) || !isValidWeekday(date, rule) || isExcludedDate(date, rule)) {
    return {
      rule,
      date,
      amount: safeAmount,
      rawSavings,
      savings: 0,
      uncappedSavings: 0,
      limitingCondition: isExcludedDate(date, rule) ? 'excluded' : 'wrong_day',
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
  const capLimit = remainingCap === undefined ? tightestCapAmount(caps) : remainingCap;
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

export function purchaseId(date: string, category: string, merchant: string, promoId?: string | null): string {
  if (promoId) return `${date}|${promoId}`;
  return `${date}|${category}|${merchant}`;
}
