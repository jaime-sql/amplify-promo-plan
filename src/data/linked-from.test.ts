import { describe, expect, it } from 'vitest';
import type { PromoRule } from '../../data/schema/promo';
import { calculatePlan } from '../calculator/calculate';

/** Example promo used only by this test. Not a real bank promotion. */
const examplePromo: PromoRule = {
  bank: 'Promerica',
  product: 'Promerica Libre Gold Visa',
  category: 'Súper',
  merchant: 'Súper de ejemplo',
  percent: 20,
  caps: [],
  eligibility: {
    all_cards: false,
    bank_credit_cards: false,
    products: ['Promerica Libre Gold Visa'],
    text: 'Promerica Libre Gold Visa',
  },
  minimum: null,
  days: [],
  valid_from: '2026-12-01',
  valid_to: '2027-01-31',
  prior_step: null,
  exclusions: [],
  source_url: 'https://example.invalid/promo-plan/promos/linked',
  linked_from_url: 'https://example.invalid/promo-plan/banco',
  retrieved_at: '2026-12-29T00:00:00Z',
  example: true,
};

describe('linked_from_url', () => {
  it('keeps the bank page URL from example data on the planned purchase', () => {
    const plan = calculatePlan({
      rules: [examplePromo],
      cards: [{ bank: 'Promerica', product: 'Promerica Libre Gold Visa' }],
      amounts: { Súper: 40 },
      today: '2026-12-29',
      horizonDays: 1,
    });
    expect(examplePromo.example).toBe(true);
    expect(plan.hero?.sourceUrl).toBe('https://example.invalid/promo-plan/promos/linked');
    expect(plan.hero?.linkedFromUrl).toBe('https://example.invalid/promo-plan/banco');
  });

  it('leaves the bank page URL empty when example data omits linked_from_url', () => {
    const withoutLink = { ...examplePromo };
    delete withoutLink.linked_from_url;
    const plan = calculatePlan({
      rules: [withoutLink],
      cards: [{ bank: 'Promerica', product: 'Promerica Libre Gold Visa' }],
      amounts: { Súper: 40 },
      today: '2026-12-29',
      horizonDays: 1,
    });
    expect(plan.hero?.linkedFromUrl).toBeNull();
  });
});
