import { describe, expect, it } from 'vitest';
import type { PromoRule, SelectedCard } from '../../data/schema/promo';
import { calculatePlan } from './calculate';

const CARD: SelectedCard = { bank: 'Promerica', product: 'Promerica Libre Gold Visa' };

function rule(partial: Partial<PromoRule>): PromoRule {
  return {
    bank: 'Promerica',
    product: 'Promerica Libre Gold Visa',
    category: 'Súper',
    merchant: 'Súper de prueba',
    percent: 20,
    caps: [{ amount: 10, period: 'transaction' }],
    eligibility: {
      all_cards: false,
      products: ['Promerica Libre Gold Visa'],
      text: 'Promerica Libre Gold Visa',
    },
    minimum: null,
    days: [],
    valid_from: '2026-12-01',
    valid_to: '2027-01-31',
    prior_step: null,
    exclusions: [],
    source_url: 'https://example.invalid/test',
    retrieved_at: '2026-12-29T00:00:00Z',
    example: true,
    ...partial,
  };
}

function plan(promo: PromoRule, today: string, horizonDays: number, amount = 40) {
  return calculatePlan({
    rules: [promo],
    cards: [CARD],
    amounts: { Súper: amount },
    today,
    horizonDays,
  });
}

describe('caps', () => {
  it('applies a transaction cap independently on each purchase', () => {
    const result = plan(rule({ caps: [{ amount: 5, period: 'transaction' }], percent: 20 }), '2026-12-29', 2);
    expect(result.purchases.map((item) => item.savings)).toEqual([5, 5]);
    expect(result.totalSavings).toBe(10);
  });

  it('shares a daily cap across purchases on the same day and resets the next day', () => {
    const result = plan(rule({ caps: [{ amount: 10, period: 'day' }], percent: 20 }), '2026-12-29', 2);
    expect(result.purchases.map((item) => item.savings)).toEqual([8, 8]);
    expect(result.totalSavings).toBe(16);
  });

  it('shares a weekly cap and resets on Monday', () => {
    const result = plan(rule({ caps: [{ amount: 10, period: 'week' }], percent: 20 }), '2027-01-02', 3);
    const byDate = Object.fromEntries(result.purchases.map((item) => [item.date, item.savings]));
    expect(byDate).toEqual({
      '2027-01-02': 8,
      '2027-01-03': 2,
      '2027-01-04': 8,
    });
    expect(result.totalSavings).toBe(18);
  });

  it('limits a monthly cap across four purchases in the same month', () => {
    const result = plan(rule({ caps: [{ amount: 10, period: 'month' }], percent: 20 }), '2026-12-28', 4);
    expect(result.purchases.map((item) => item.savings)).toEqual([8, 2, 0, 0]);
    expect(result.totalSavings).toBe(10);
  });

  it('keeps a promo-wide cap across a month boundary', () => {
    const result = plan(rule({ caps: [{ amount: 10, period: 'promo' }], percent: 20 }), '2026-12-31', 2);
    const byDate = Object.fromEntries(result.purchases.map((item) => [item.date, item.savings]));
    expect(byDate).toEqual({
      '2026-12-31': 8,
      '2027-01-01': 2,
    });
    expect(result.totalSavings).toBe(10);
  });

  it('applies every cap: $25 per purchase and $25 for the whole promo', () => {
    const result = plan(
      rule({
        percent: 100,
        caps: [
          { amount: 25, period: 'transaction' },
          { amount: 25, period: 'promo' },
        ],
      }),
      '2026-12-29',
      2,
      40,
    );
    expect(result.purchases.map((item) => item.savings)).toEqual([25, 0]);
    expect(result.totalSavings).toBe(25);
  });

  it('consumes a looser cap even when a tighter cap binds the purchase', () => {
    const result = plan(
      rule({
        percent: 100,
        caps: [
          { amount: 5, period: 'transaction' },
          { amount: 12, period: 'promo' },
        ],
      }),
      '2026-12-29',
      3,
      40,
    );
    expect(result.purchases.map((item) => item.savings)).toEqual([5, 5, 2]);
    expect(result.totalSavings).toBe(12);
  });

  it('treats a card cap like a promo cap across purchases', () => {
    const result = plan(
      rule({
        percent: 100,
        caps: [{ amount: 25, period: 'card' }],
      }),
      '2026-12-29',
      2,
      40,
    );
    expect(result.purchases.map((item) => item.savings)).toEqual([25, 0]);
    expect(result.totalSavings).toBe(25);
  });

  it('treats an empty caps list as no cap', () => {
    const result = plan(rule({ caps: [], percent: 20 }), '2026-12-29', 1);
    expect(result.hero?.savings).toBe(8);
    expect(result.hero?.limitingCondition).toBe('none');
  });
});

describe('prior steps', () => {
  it('keeps appointment and code as required prior steps', () => {
    const appointment = plan(rule({ prior_step: 'appointment', caps: [] }), '2026-12-29', 1);
    const code = plan(rule({ prior_step: 'code', caps: [] }), '2026-12-29', 1);
    expect(appointment.hero?.priorStep).toBe('appointment');
    expect(code.hero?.priorStep).toBe('code');
    expect(appointment.hero?.savings).toBe(8);
    expect(code.hero?.savings).toBe(8);
  });
});
