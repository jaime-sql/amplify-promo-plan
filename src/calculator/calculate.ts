import type { PromoRule, SelectedCard } from '../../data/schema/promo';
import { promoAppliesToCard } from '../cards/aliases';
import { addDays, parseISODate, toISODate } from './dates';
import { capPeriodOf, evaluatePromo, purchaseId } from './evaluate';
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
  const specific = matches.find(
    (card) => promoAppliesToCard({ bank: rule.bank, product: rule.product }, card) && card.product === rule.product,
  );
  return specific ?? matches[0];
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
  return `${rule.bank}::${rule.product}::${rule.category}::${rule.merchant}::${rule.percent}::${rule.cap ?? ''}`;
}

function toPurchase(
  evaluated: ReturnType<typeof evaluatePromo>,
  defaultAmount: number,
  card: SelectedCard,
): RankedPurchase {
  const { rule } = evaluated;
  return {
    id: purchaseId(evaluated.date, rule.category, rule.merchant),
    date: evaluated.date,
    category: rule.category,
    merchant: rule.merchant,
    bank: card.bank,
    product: card.product,
    amount: evaluated.amount,
    defaultAmount,
    percent: rule.percent,
    cap: rule.cap,
    capPeriod: rule.cap_period ?? null,
    minimum: rule.minimum,
    rawSavings: evaluated.rawSavings,
    savings: evaluated.savings,
    uncappedSavings: evaluated.uncappedSavings,
    limitingCondition: evaluated.limitingCondition,
    priorStep: evaluated.priorStep,
    finePrint: evaluated.finePrint,
    exclusions: rule.exclusions,
    days: rule.days,
    rank: 0,
    example: rule.example === true,
    sourceUrl: rule.source_url,
    retrievedAt: rule.retrieved_at,
    validFrom: rule.valid_from,
    validTo: rule.valid_to,
  };
}

function remainingFor(
  rule: PromoRule,
  date: string,
  used: Map<string, number>,
): number | null {
  if (rule.cap == null) return null;
  const period = capPeriodOf(rule);
  const key = capPeriodKey(period, date);
  if (!key) return rule.cap;
  const spent = used.get(`${promoIdentity(rule)}::${key}`) ?? 0;
  return roundCents(Math.max(0, rule.cap - spent));
}

function consumeCap(rule: PromoRule, date: string, savings: number, used: Map<string, number>): void {
  if (rule.cap == null || savings <= 0) return;
  const period = capPeriodOf(rule);
  const key = capPeriodKey(period, date);
  if (!key) return;
  const mapKey = `${promoIdentity(rule)}::${key}`;
  used.set(mapKey, roundCents((used.get(mapKey) ?? 0) + savings));
}

export function calculatePlan(input: CalculatorInput): PlanResult {
  const horizon = input.horizonDays ?? DEFAULT_HORIZON;
  const todayDate = parseISODate(input.today);
  const used = new Map<string, number>();

  const days: DayPlan[] = [];
  const all: RankedPurchase[] = [];

  for (let i = 0; i < horizon; i += 1) {
    const date = toISODate(addDays(todayDate, i));
    const bestBySlot = new Map<string, { purchase: RankedPurchase; rule: PromoRule }>();

    for (const rule of input.rules) {
      const card = matchingCard(rule, input.cards);
      if (!card) continue;
      const defaultAmount = amountFor(rule.category, input.amounts);
      const evaluated = evaluatePromo(rule, defaultAmount, date, remainingFor(rule, date, used));
      if (!evaluated.applies) continue;
      const purchase = toPurchase(evaluated, defaultAmount, card);
      const slot = `${rule.category}::${rule.merchant}`;
      const current = bestBySlot.get(slot);
      if (!current || betterPurchase(current.purchase, purchase) === purchase) {
        bestBySlot.set(slot, { purchase, rule });
      }
    }

    const chosen = [...bestBySlot.values()];
    for (const item of chosen) consumeCap(item.rule, date, item.purchase.savings, used);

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

  return {
    today: input.today,
    days,
    purchases: ranked,
    totalSavings: roundCents(ranked.reduce((sum, item) => sum + item.savings, 0)),
    uncappedTotal: roundCents(ranked.reduce((sum, item) => sum + item.uncappedSavings, 0)),
    hero,
    todayOthers,
    nextPurchase,
  };
}
