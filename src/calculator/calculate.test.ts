import { describe, expect, it } from 'vitest';
import type { PromoRule, SelectedCard } from '../../data/schema/promo';
import exampleDataset from '../../data/promos.example.json';
import { calculatePlan } from './calculate';
import { evaluatePromo } from './evaluate';
import type { PromoDataset } from '../../data/schema/promo';

const TODAY = '2026-12-29'; // Tuesday
const AMOUNTS = {
  Súper: 80,
  Farmacia: 40,
  Combustible: 60,
  Restaurantes: 45,
  Cafetería: 25,
};

const dataset = exampleDataset as PromoDataset;
const ALL_CARDS: SelectedCard[] = [
  { bank: 'Promerica', product: 'Promerica Libre Gold Visa' },
  { bank: 'BAC', product: 'BAC Visa Clásica' },
  { bank: 'Cuscatlán', product: 'Cuscatlán Cash Back Mastercard' },
];

function rule(partial: Partial<PromoRule> & Pick<PromoRule, 'bank' | 'product' | 'category'>): PromoRule {
  return {
    merchant: `${partial.category} de prueba`,
    percent: 20,
    caps: [{ amount: 10, period: 'transaction' }],
    eligibility: {
      all_cards: false,
      products: [partial.product],
      text: partial.product,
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

describe('evaluatePromo', () => {
  it('applies the cap when percent savings exceed it', () => {
    const promo = rule({
      bank: 'Promerica',
      product: 'Promerica Libre Gold Visa',
      category: 'Súper',
      percent: 20,
      caps: [{ amount: 10, period: 'transaction' }],
    });
    const result = evaluatePromo(promo, 80, TODAY);
    expect(result.rawSavings).toBe(16);
    expect(result.savings).toBe(10);
    expect(result.limitingCondition).toBe('cap');
    expect(result.applies).toBe(true);
  });

  it('returns zero savings when the amount is below the minimum', () => {
    const promo = rule({
      bank: 'Cuscatlán',
      product: 'Cuscatlán Cash Back Mastercard',
      category: 'Restaurantes',
      percent: 20,
      caps: [{ amount: 20, period: 'transaction' }],
      minimum: 30,
      days: ['martes'],
    });
    const result = evaluatePromo(promo, 20, TODAY);
    expect(result.rawSavings).toBe(4);
    expect(result.savings).toBe(0);
    expect(result.limitingCondition).toBe('minimum');
    expect(result.uncappedSavings).toBe(0);
  });

  it('returns zero savings on the wrong weekday', () => {
    const promo = rule({
      bank: 'Promerica',
      product: 'Promerica Libre Gold Visa',
      category: 'Cafetería',
      days: ['sábado'],
    });
    const result = evaluatePromo(promo, 25, TODAY);
    expect(result.savings).toBe(0);
    expect(result.limitingCondition).toBe('wrong_day');
    expect(result.applies).toBe(false);
  });

  it('keeps the required prior step on an otherwise valid promo', () => {
    const promo = rule({
      bank: 'BAC',
      product: 'BAC Visa Clásica',
      category: 'Farmacia',
      percent: 15,
      caps: [{ amount: 15, period: 'transaction' }],
      prior_step: 'activar',
    });
    const result = evaluatePromo(promo, 40, TODAY);
    expect(result.savings).toBe(6);
    expect(result.priorStep).toBe('activar');
    expect(result.limitingCondition).toBe('none');
  });

  it('rounds cent amounts instead of dropping them', () => {
    const promo = rule({
      bank: 'Promerica',
      product: 'Promerica Libre Gold Visa',
      category: 'Súper',
      percent: 20,
      caps: [{ amount: 10, period: 'transaction' }],
    });
    const result = evaluatePromo(promo, 12.5, TODAY);
    expect(result.rawSavings).toBe(2.5);
    expect(result.savings).toBe(2.5);
    expect(result.limitingCondition).toBe('none');
  });
});

describe('calculatePlan', () => {
  it('uses the injected today date and ranks the example week', () => {
    const plan = calculatePlan({
      rules: dataset.promos,
      cards: ALL_CARDS,
      amounts: AMOUNTS,
      today: TODAY,
    });

    expect(plan.today).toBe(TODAY);
    expect(plan.hero?.category).toBe('Súper');
    expect(plan.hero?.savings).toBe(10);
    expect(plan.hero?.priorStep).toBe('reportar');
    expect(plan.todayOthers.map((item) => item.category)).toEqual(['Farmacia']);
    expect(plan.totalSavings).toBe(42);
    expect(plan.uncappedTotal).toBe(51);
    expect(plan.purchases.map((item) => [item.category, item.rank, item.savings])).toEqual([
      ['Combustible', 1, 12],
      ['Súper', 2, 10],
      ['Restaurantes', 3, 9],
      ['Farmacia', 4, 6],
      ['Cafetería', 5, 5],
    ]);
  });

  it('chooses the card with the best real savings after caps', () => {
    const rules: PromoRule[] = [
      rule({
        bank: 'Promerica',
        product: 'Promerica Libre Gold Visa',
        category: 'Súper',
        merchant: 'Súper de prueba',
        percent: 20,
        caps: [{ amount: 5, period: 'transaction' }],
      }),
      rule({
        bank: 'BAC',
        product: 'BAC Visa Clásica',
        category: 'Súper',
        merchant: 'Súper de prueba',
        percent: 10,
        caps: [{ amount: 50, period: 'transaction' }],
      }),
    ];
    const plan = calculatePlan({
      rules,
      cards: ALL_CARDS.slice(0, 2),
      amounts: { Súper: 80 },
      today: TODAY,
      horizonDays: 1,
    });
    expect(plan.purchases).toHaveLength(1);
    expect(plan.purchases[0].product).toBe('BAC Visa Clásica');
    expect(plan.purchases[0].savings).toBe(8);
  });

  it('does not schedule a Saturday-only promo on Tuesday', () => {
    const plan = calculatePlan({
      rules: dataset.promos,
      cards: [{ bank: 'Promerica', product: 'Promerica Libre Gold Visa' }],
      amounts: AMOUNTS,
      today: TODAY,
    });
    const tuesday = plan.days.find((day) => day.date === TODAY);
    expect(tuesday?.purchases.map((item) => item.category)).toEqual(['Súper']);
    expect(plan.days.some((day) => day.purchases.some((item) => item.category === 'Cafetería'))).toBe(
      true,
    );
  });

  it('recomputes totals when a typical amount falls below the minimum', () => {
    const plan = calculatePlan({
      rules: dataset.promos,
      cards: ALL_CARDS,
      amounts: { ...AMOUNTS, Restaurantes: 20 },
      today: TODAY,
    });
    const restaurants = plan.purchases.find((item) => item.category === 'Restaurantes');
    expect(restaurants?.savings).toBe(0);
    expect(restaurants?.limitingCondition).toBe('minimum');
    expect(plan.totalSavings).toBe(33);
  });

  it('changes with a different injected today', () => {
    const saturday = calculatePlan({
      rules: dataset.promos,
      cards: [{ bank: 'Promerica', product: 'Promerica Libre Gold Visa' }],
      amounts: AMOUNTS,
      today: '2027-01-02',
      horizonDays: 1,
    });
    expect(saturday.hero?.category).toBe('Cafetería');
    expect(saturday.hero?.savings).toBe(5);
  });
});
