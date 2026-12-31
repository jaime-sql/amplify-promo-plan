import type { PromoCap, PromoRule, SelectedCard } from '../../data/schema/promo';
import { appliesViaBankCreditCards, bankCreditCardsNote, promoAppliesToCard } from '../cards/aliases';
import { capsOf, isExcludedDate, normalizeRule, promoSlotKey, resolvePriorStepTiming } from '../data/normalize';
import { addDays, parseISODate, toISODate } from './dates';
import { evaluatePromo, isDateInRange, isValidWeekday, purchaseId, tightestCapAmount } from './evaluate';
import { roundCents } from './money';
import { capPeriodKey } from './periods';
import type { CalculatorInput, DayPlan, PlanResult, RankedPurchase } from './types';

const DEFAULT_HORIZON = 7;
const FALLBACK_AMOUNT = 40;

function amountFor(category: string, amounts: CalculatorInput['amounts']): number {
  const value = amounts[category];
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return roundCents(value);
  }
  return FALLBACK_AMOUNT;
}

function matchingCard(rule: PromoRule, cards: SelectedCard[]): SelectedCard | null {
  const matches = cards.filter((card) => promoAppliesToCard(rule, card));
  if (!matches.length) return null;
  const specific = matches.find((card) => card.product === rule.product);
  return specific ?? matches[0];
}

function betterWeekly(a: RankedPurchase, b: RankedPurchase): RankedPurchase {
  if (a.savings !== b.savings) return a.savings > b.savings ? a : b;
  if (a.date !== b.date) return a.date < b.date ? a : b;
  return a.merchant <= b.merchant ? a : b;
}

function betterPurchase(a: RankedPurchase, b: RankedPurchase): RankedPurchase {
  if (a.savings !== b.savings) return a.savings > b.savings ? a : b;
  if (a.rawSavings !== b.rawSavings) return a.rawSavings > b.rawSavings ? a : b;
  if (a.percent !== b.percent) return a.percent > b.percent ? a : b;
  const aKey = `${a.bank}::${a.product}`;
  const bKey = `${b.bank}::${b.product}`;
  return aKey <= bKey ? a : b;
}

function promoIdentity(rule: PromoRule): string {
  const caps = capsOf(rule)
    .map((cap) => `${cap.amount}:${cap.period}`)
    .join(',');
  return `${rule.bank}::${rule.product}::${rule.category}::${rule.merchant}::${rule.percent}::${caps}`;
}

function capMapKey(rule: PromoRule, cap: PromoCap, index: number, date: string): string | null {
  const window = capPeriodKey(cap.period, date);
  if (!window) return null;
  return `${promoIdentity(rule)}::${index}::${cap.period}::${window}`;
}

function remainingFor(rule: PromoRule, date: string, used: Map<string, number>): number | null {
  const caps = capsOf(rule);
  if (!caps.length) return null;
  let tightest = Number.POSITIVE_INFINITY;
  caps.forEach((cap, index) => {
    const key = capMapKey(rule, cap, index, date);
    const spent = key ? (used.get(key) ?? 0) : 0;
    const remaining = roundCents(Math.max(0, cap.amount - spent));
    if (remaining < tightest) tightest = remaining;
  });
  return roundCents(tightest);
}

function consumeCaps(rule: PromoRule, date: string, savings: number, used: Map<string, number>): void {
  if (savings <= 0) return;
  capsOf(rule).forEach((cap, index) => {
    const key = capMapKey(rule, cap, index, date);
    if (!key) return;
    used.set(key, roundCents((used.get(key) ?? 0) + savings));
  });
}

function toPurchase(
  evaluated: ReturnType<typeof evaluatePromo>,
  defaultAmount: number,
  card: SelectedCard,
  remainingCap: number | null,
): RankedPurchase {
  const { rule } = evaluated;
  const caps = capsOf(rule);
  return {
    id: purchaseId(evaluated.date, rule.category, rule.merchant, rule.id),
    promoId: rule.id ?? null,
    itemScope: rule.item_scope ?? null,
    date: evaluated.date,
    category: rule.category,
    merchant: rule.merchant,
    bank: card.bank,
    product: card.product,
    amount: evaluated.amount,
    defaultAmount,
    percent: rule.percent,
    cap: remainingCap ?? tightestCapAmount(caps),
    caps,
    minimum: rule.minimum,
    rawSavings: evaluated.rawSavings,
    savings: evaluated.savings,
    uncappedSavings: evaluated.uncappedSavings,
    limitingCondition: evaluated.limitingCondition,
    priorStep: evaluated.priorStep,
    priorStepTiming: resolvePriorStepTiming(rule.prior_step, rule.prior_step_timing),
    eligibilityText: rule.eligibility?.text ?? '',
    creditCardNote: appliesViaBankCreditCards(rule, card) ? bankCreditCardsNote(rule.bank) : null,
    finePrint: evaluated.finePrint,
    exclusions: rule.exclusions,
    days: rule.days,
    rank: 0,
    example: rule.example === true,
    sourceUrl: rule.source_url,
    linkedFromUrl: rule.linked_from_url?.startsWith('https://') ? rule.linked_from_url : null,
    retrievedAt: rule.retrieved_at,
    validFrom: rule.valid_from,
    validTo: rule.valid_to,
  };
}

export function calculatePlan(input: CalculatorInput): PlanResult {
  const horizon = input.horizonDays ?? DEFAULT_HORIZON;
  const todayDate = parseISODate(input.today);
  const used = new Map<string, number>();
  const rules = input.rules.map((rule) => normalizeRule(rule));

  const days: DayPlan[] = [];
  const all: RankedPurchase[] = [];

  for (let i = 0; i < horizon; i += 1) {
    const date = toISODate(addDays(todayDate, i));
    const bestBySlot = new Map<string, { purchase: RankedPurchase; rule: PromoRule }>();

    for (const rule of rules) {
      const card = matchingCard(rule, input.cards);
      if (!card) continue;
      const defaultAmount = amountFor(rule.category, input.amounts);
      const remaining = remainingFor(rule, date, used);
      const evaluated = evaluatePromo(rule, defaultAmount, date, remaining);
      if (!evaluated.applies) continue;
      const purchase = toPurchase(evaluated, defaultAmount, card, remaining);
      const slot = promoSlotKey(rule);
      const current = bestBySlot.get(slot);
      if (!current || betterPurchase(current.purchase, purchase) === purchase) {
        bestBySlot.set(slot, { purchase, rule });
      }
    }

    const chosen = [...bestBySlot.values()];
    for (const item of chosen) consumeCaps(item.rule, date, item.purchase.savings, used);

    const purchases = chosen
      .map((item) => item.purchase)
      .sort((a, b) => {
        if (b.savings !== a.savings) return b.savings - a.savings;
        return a.category.localeCompare(b.category, 'es');
      });
    if (!purchases.length) continue;
    const savings = roundCents(purchases.reduce((sum, item) => sum + item.savings, 0));
    days.push({ date, purchases, savings });
    all.push(...purchases);
  }

  const ranked = [...all].sort((a, b) => {
    if (b.savings !== a.savings) return b.savings - a.savings;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.category.localeCompare(b.category, 'es');
  });
  ranked.forEach((item, index) => {
    item.rank = index + 1;
  });
  const rankById = new Map(ranked.map((item) => [item.id, item.rank]));
  for (const day of days) {
    for (const purchase of day.purchases) {
      purchase.rank = rankById.get(purchase.id) ?? 0;
    }
  }

  const todayPlan = days.find((day) => day.date === input.today);
  const hero = todayPlan?.purchases[0] ?? null;
  const todayOthers = todayPlan?.purchases.slice(1) ?? [];
  const nextPurchase = days.find((day) => day.date !== input.today)?.purchases[0] ?? null;
  const weekly = weeklyBestPurchases(rules, input.cards, input.amounts, input.today, horizon);

  return {
    today: input.today,
    days,
    purchases: ranked,
    totalSavings: weekly.totalSavings,
    uncappedTotal: weekly.uncappedTotal,
    bestPurchaseIds: weekly.ids,
    hero,
    todayOthers,
    nextPurchase,
  };
}

function countsTowardBestDay(rule: PromoRule, date: string): boolean {
  if (rule.blackout_unparsed !== true) return true;
  const otherwiseValid = isDateInRange(date, rule) && isValidWeekday(date, rule) && !isExcludedDate(date, rule);
  return !otherwiseValid;
}

/** One purchase per category: the best promo/day in the horizon, evaluated on its own. */
export function weeklyBestPurchases(
  rules: PromoRule[],
  cards: SelectedCard[],
  amounts: CalculatorInput['amounts'],
  today: string,
  horizon = DEFAULT_HORIZON,
): { totalSavings: number; uncappedTotal: number; ids: string[] } {
  const todayDate = parseISODate(today);
  const best = new Map<string, RankedPurchase>();

  for (let i = 0; i < horizon; i += 1) {
    const date = toISODate(addDays(todayDate, i));
    for (const rule of rules) {
      const card = matchingCard(rule, cards);
      if (!card || rule.item_scope || !countsTowardBestDay(rule, date)) continue;
      const amount = amountFor(rule.category, amounts);
      const evaluated = evaluatePromo(rule, amount, date);
      if (!evaluated.applies || evaluated.savings <= 0) continue;
      const purchase = toPurchase(evaluated, amount, card, tightestCapAmount(capsOf(rule)));
      const current = best.get(rule.category);
      if (!current || betterWeekly(purchase, current) === purchase) best.set(rule.category, purchase);
    }
  }

  const chosen = [...best.values()];
  return {
    totalSavings: roundCents(chosen.reduce((sum, item) => sum + item.savings, 0)),
    uncappedTotal: roundCents(chosen.reduce((sum, item) => sum + item.uncappedSavings, 0)),
    ids: chosen.map((item) => item.id),
  };
}
