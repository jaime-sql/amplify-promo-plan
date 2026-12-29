import type { PromoRule, SelectedCard } from '../../data/schema/promo';
import { addDays, parseISODate, toISODate } from './dates';
import { cardKey, evaluatePromo, purchaseId } from './evaluate';
import { roundCents } from './money';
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

function cardSelected(rule: PromoRule, cards: SelectedCard[]): boolean {
  return cards.some((card) => card.bank === rule.bank && card.product === rule.product);
}

function betterPurchase(a: RankedPurchase, b: RankedPurchase): RankedPurchase {
  if (a.savings !== b.savings) return a.savings > b.savings ? a : b;
  if (a.rawSavings !== b.rawSavings) return a.rawSavings > b.rawSavings ? a : b;
  if (a.percent !== b.percent) return a.percent > b.percent ? a : b;
  const aKey = cardKey(a.bank, a.product);
  const bKey = cardKey(b.bank, b.product);
  return aKey <= bKey ? a : b;
}

function toPurchase(
  evaluated: ReturnType<typeof evaluatePromo>,
  defaultAmount: number,
): RankedPurchase {
  const { rule } = evaluated;
  return {
    id: purchaseId(evaluated.date, rule.category, rule.merchant),
    date: evaluated.date,
    category: rule.category,
    merchant: rule.merchant,
    bank: rule.bank,
    product: rule.product,
    amount: evaluated.amount,
    defaultAmount,
    percent: rule.percent,
    cap: rule.cap,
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
  };
}

export function calculatePlan(input: CalculatorInput): PlanResult {
  const horizon = input.horizonDays ?? DEFAULT_HORIZON;
  const todayDate = parseISODate(input.today);
  const selectedRules = input.rules.filter((rule) => cardSelected(rule, input.cards));

  const days: DayPlan[] = [];
  const all: RankedPurchase[] = [];

  for (let i = 0; i < horizon; i += 1) {
    const date = toISODate(addDays(todayDate, i));
    const bestBySlot = new Map<string, RankedPurchase>();

    for (const rule of selectedRules) {
      const defaultAmount = amountFor(rule.category, input.amounts);
      const evaluated = evaluatePromo(rule, defaultAmount, date);
      if (!evaluated.applies) continue;
      const purchase = toPurchase(evaluated, defaultAmount);
      const slot = `${rule.category}::${rule.merchant}`;
      const current = bestBySlot.get(slot);
      bestBySlot.set(slot, current ? betterPurchase(current, purchase) : purchase);
    }

    const purchases = [...bestBySlot.values()].sort((a, b) => {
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
