import type { PriorStep, PriorStepTiming, PromoCap, PromoRule, SelectedCard, TypicalAmounts } from '../../data/schema/promo';

export type LimitingCondition = 'cap' | 'minimum' | 'wrong_day' | 'excluded' | 'none';

export interface CalculatorInput {
  rules: PromoRule[];
  cards: SelectedCard[];
  amounts: TypicalAmounts;
  /** Injectable calendar day, YYYY-MM-DD. */
  today: string;
  /** How many days to plan, starting at `today`. Default 7. */
  horizonDays?: number;
}

export interface EvaluatedPromo {
  rule: PromoRule;
  date: string;
  amount: number;
  rawSavings: number;
  savings: number;
  uncappedSavings: number;
  limitingCondition: LimitingCondition;
  priorStep: PriorStep;
  finePrint: string[];
  applies: boolean;
}

export interface RankedPurchase {
  id: string;
  /** Stable promo id when the dataset provides one. */
  promoId: string | null;
  /** Bank item-scope wording, verbatim. Null when the promo is not item-scoped. */
  itemScope: string | null;
  date: string;
  category: string;
  merchant: string;
  bank: string;
  product: string;
  amount: number;
  defaultAmount: number;
  percent: number;
  cap: number | null;
  caps: PromoCap[];
  minimum: number | null;
  sourceUrl: string;
  linkedFromUrl: string | null;
  retrievedAt: string;
  validFrom: string;
  validTo: string;
  rawSavings: number;
  savings: number;
  uncappedSavings: number;
  limitingCondition: LimitingCondition;
  priorStep: PriorStep;
  priorStepTiming: PriorStepTiming | null;
  eligibilityText: string;
  creditCardNote: string | null;
  finePrint: string[];
  exclusions: string[];
  days: PromoRule['days'];
  rank: number;
  example: boolean;
}

export interface DayPlan {
  date: string;
  purchases: RankedPurchase[];
  savings: number;
}

export interface PlanResult {
  today: string;
  days: DayPlan[];
  purchases: RankedPurchase[];
  totalSavings: number;
  uncappedTotal: number;
  /** Purchase ids that count toward the weekly total: one best purchase per category. */
  bestPurchaseIds: string[];
  hero: RankedPurchase | null;
  todayOthers: RankedPurchase[];
  nextPurchase: RankedPurchase | null;
}
