import { addDays, parseISODate, toISODate } from './dates';

export type CapPeriod = 'transaction' | 'day' | 'week' | 'month' | 'promotion' | 'unspecified';

export interface SequenceCap {
  amount_usd: number;
  period: CapPeriod;
}

export interface SequencePriorStep {
  type: string;
  text: string | null;
}

export interface SequencePromo {
  id: string;
  percent: number;
  cap: SequenceCap | null;
  minimum: number | null;
  days: number[] | null;
  valid_from: string | null;
  valid_to: string | null;
  prior_step: SequencePriorStep | null;
}

export interface SequencePurchase {
  amount_usd: number;
  date: string;
  completed_prior_steps: string[];
}

export type EvaluationReason =
  | 'ok'
  | 'below_minimum'
  | 'wrong_weekday'
  | 'outside_validity'
  | 'prior_step_required'
  | 'cap_reached';

export interface PromoEvaluation {
  savings_usd: number;
  reason: EvaluationReason;
  show_prior_step: boolean;
  conditional_savings_usd: number | null;
}

export interface PurchaseEvaluation {
  selected_promo_id: string | null;
  savings_usd: number;
  evaluations: Record<string, PromoEvaluation>;
}

export interface SequenceResult {
  purchases: PurchaseEvaluation[];
  total_savings_usd: number;
}

/** Decimal half-up to cents, using integer arithmetic where possible. */
export function roundHalfUpCents(amountUsd: number, percent: number): number {
  const amountCents = Math.round(amountUsd * 100);
  const rawCents = (amountCents * percent) / 100;
  return Math.floor(rawCents + 0.5) / 100;
}

function isoWeekday(date: string): number {
  const day = parseISODate(date).getDay();
  return day === 0 ? 7 : day;
}

function weekStart(date: string): string {
  const iso = isoWeekday(date);
  return toISODate(addDays(parseISODate(date), 1 - iso));
}

function periodKey(period: CapPeriod, date: string): string | null {
  if (period === 'transaction' || period === 'unspecified') return null;
  if (period === 'day') return date;
  if (period === 'week') return weekStart(date);
  if (period === 'month') return date.slice(0, 7);
  return 'promotion';
}

function inValidity(date: string, promo: SequencePromo): boolean {
  if (promo.valid_from && date < promo.valid_from) return false;
  if (promo.valid_to && date > promo.valid_to) return false;
  return true;
}

function usedKey(promoId: string, key: string): string {
  return `${promoId}::${key}`;
}

function evaluateOne(
  promo: SequencePromo,
  purchase: SequencePurchase,
  used: Map<string, number>,
): PromoEvaluation {
  if (!inValidity(purchase.date, promo)) {
    return {
      savings_usd: 0,
      reason: 'outside_validity',
      show_prior_step: false,
      conditional_savings_usd: null,
    };
  }

  if (promo.days && !promo.days.includes(isoWeekday(purchase.date))) {
    return {
      savings_usd: 0,
      reason: 'wrong_weekday',
      show_prior_step: false,
      conditional_savings_usd: null,
    };
  }

  if (promo.minimum != null && purchase.amount_usd < promo.minimum) {
    return {
      savings_usd: 0,
      reason: 'below_minimum',
      show_prior_step: false,
      conditional_savings_usd: null,
    };
  }

  const raw = roundHalfUpCents(purchase.amount_usd, promo.percent);
  let capped = raw;
  if (promo.cap) {
    const key = periodKey(promo.cap.period, purchase.date);
    const already = key ? (used.get(usedKey(promo.id, key)) ?? 0) : 0;
    const remainingUsd = key
      ? Math.max(0, Math.round(promo.cap.amount_usd * 100) - Math.round(already * 100)) / 100
      : promo.cap.amount_usd;
    if (remainingUsd <= 0) {
      return {
        savings_usd: 0,
        reason: 'cap_reached',
        show_prior_step: false,
        conditional_savings_usd: null,
      };
    }
    capped = Math.min(raw, remainingUsd);
  }

  const needsStep = promo.prior_step != null && promo.prior_step.type !== 'none';
  const completed = purchase.completed_prior_steps.includes(promo.id);
  if (needsStep && !completed) {
    return {
      savings_usd: 0,
      reason: 'prior_step_required',
      show_prior_step: true,
      conditional_savings_usd: capped,
    };
  }

  return {
    savings_usd: capped,
    reason: 'ok',
    show_prior_step: false,
    conditional_savings_usd: null,
  };
}

export function evaluatePurchaseSequence(
  promos: SequencePromo[],
  purchases: SequencePurchase[],
): SequenceResult {
  const used = new Map<string, number>();
  const results: PurchaseEvaluation[] = [];
  let total = 0;

  for (const purchase of purchases) {
    const evaluations: Record<string, PromoEvaluation> = {};
    let selected: string | null = null;
    let best = 0;

    for (const promo of promos) {
      const evaluation = evaluateOne(promo, purchase, used);
      evaluations[promo.id] = evaluation;
      if (evaluation.savings_usd > best) {
        best = evaluation.savings_usd;
        selected = promo.id;
      }
    }

    if (selected) {
      const chosen = promos.find((promo) => promo.id === selected);
      if (chosen?.cap) {
        const key = periodKey(chosen.cap.period, purchase.date);
        if (key) {
          const mapKey = usedKey(chosen.id, key);
          const next = (used.get(mapKey) ?? 0) + best;
          used.set(mapKey, Math.round(next * 100) / 100);
        }
      }
    }

    results.push({
      selected_promo_id: selected,
      savings_usd: best,
      evaluations,
    });
    total = Math.round((total + best) * 100) / 100;
  }

  return { purchases: results, total_savings_usd: total };
}
