import type {
  CapPeriod,
  ExcludedDateRange,
  PriorStepTiming,
  PromoCap,
  PromoEligibility,
  PromoRule,
} from '../../data/schema/promo';

const CAP_PERIODS = new Set<CapPeriod>(['transaction', 'day', 'week', 'month', 'promo', 'card']);

export const UNCLEAR_ELIGIBILITY: PromoEligibility = {
  all_cards: false,
  bank_credit_cards: false,
  products: [],
  text: '',
};

function isCapPeriod(value: unknown): value is CapPeriod {
  return typeof value === 'string' && CAP_PERIODS.has(value as CapPeriod);
}

export function capsOf(rule: Pick<PromoRule, 'caps' | 'cap' | 'cap_period'>): PromoCap[] {
  if (Array.isArray(rule.caps)) {
    return rule.caps.filter(
      (cap) => cap && typeof cap.amount === 'number' && Number.isFinite(cap.amount) && isCapPeriod(cap.period),
    );
  }
  if (typeof rule.cap === 'number' && Number.isFinite(rule.cap)) {
    const period = isCapPeriod(rule.cap_period) ? rule.cap_period : 'transaction';
    return [{ amount: rule.cap, period }];
  }
  return [];
}

export function eligibilityOf(rule: Pick<PromoRule, 'eligibility'>): PromoEligibility {
  const value = rule.eligibility;
  if (!value || typeof value !== 'object') return { ...UNCLEAR_ELIGIBILITY };
  return {
    all_cards: value.all_cards === true,
    bank_credit_cards: value.bank_credit_cards === true,
    products: Array.isArray(value.products)
      ? value.products.filter((item) => typeof item === 'string' && item.length > 0)
      : [],
    text: typeof value.text === 'string' ? value.text : '',
  };
}

export function resolvePriorStepTiming(
  step: PromoRule['prior_step'],
  timing?: PriorStepTiming | null,
): PriorStepTiming | null {
  if (!step) return null;
  if (timing === 'before' || timing === 'after') return timing;
  return step === 'reportar' ? 'after' : 'before';
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function excludedDatesOf(rule: Pick<PromoRule, 'excluded_dates'>): ExcludedDateRange[] {
  if (!Array.isArray(rule.excluded_dates)) return [];
  return rule.excluded_dates.filter(
    (range) =>
      range &&
      typeof range.from === 'string' &&
      typeof range.to === 'string' &&
      ISO_DATE.test(range.from) &&
      ISO_DATE.test(range.to),
  );
}

export function isExcludedDate(date: string, rule: Pick<PromoRule, 'excluded_dates'>): boolean {
  return excludedDatesOf(rule).some((range) => date >= range.from && date <= range.to);
}

export function normalizeRule(rule: PromoRule): PromoRule {
  return {
    ...rule,
    caps: capsOf(rule),
    eligibility: eligibilityOf(rule),
    prior_step_timing: resolvePriorStepTiming(rule.prior_step, rule.prior_step_timing),
    exclusions: Array.isArray(rule.exclusions) ? rule.exclusions : [],
    days: Array.isArray(rule.days) ? rule.days : [],
    excluded_dates: excludedDatesOf(rule),
    blackout_unparsed: rule.blackout_unparsed === true,
    id: typeof rule.id === 'string' && rule.id.trim() ? rule.id.trim() : undefined,
    item_scope: typeof rule.item_scope === 'string' && rule.item_scope.trim() ? rule.item_scope.trim() : undefined,
  };
}

export function promoSlotKey(rule: Pick<PromoRule, 'id' | 'category' | 'merchant'>): string {
  return rule.id ? rule.id : `${rule.category}::${rule.merchant}`;
}
