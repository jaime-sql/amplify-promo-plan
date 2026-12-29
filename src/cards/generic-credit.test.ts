import { describe, expect, it } from 'vitest';
import type { ProductRecord, PromoRule } from '../../data/schema/promo';
import { calculatePlan } from '../calculator/calculate';
import { buildCatalog } from './catalog';
import { canonicalProduct, promoAppliesToCard } from './aliases';

/** Synthetic example catalog. Not real bank products. */
const EXAMPLE_PRODUCTS: ProductRecord[] = [
  { bank: 'Banco Agrícola', name: 'Visa Infinite Agrícola', aliases: [], type: 'credit' },
  { bank: 'Banco Agrícola', name: 'Otra tarjeta de crédito Agrícola', aliases: [], type: 'credit' },
];

function examplePromo(partial: Partial<PromoRule> & Pick<PromoRule, 'merchant' | 'category'>): PromoRule {
  return {
    bank: 'Banco Agrícola',
    product: 'Tarjetas de crédito Agrícola',
    percent: 10,
    caps: [],
    eligibility: {
      all_cards: false,
      bank_credit_cards: true,
      products: [],
      text: 'tarjetas de crédito Agrícola',
    },
    minimum: null,
    days: [],
    valid_from: '2026-12-01',
    valid_to: '2027-01-31',
    prior_step: null,
    exclusions: [],
    source_url: 'https://example.invalid/agricola',
    retrieved_at: '2026-12-29T00:00:00Z',
    example: true,
    ...partial,
  };
}

describe('example generic credit card matching', () => {
  it('gives Otra tarjeta de crédito Agrícola the 7 bank credit-card promos and not the product-specific promo', () => {
    buildCatalog([], EXAMPLE_PRODUCTS);
    const creditPromos = Array.from({ length: 7 }, (_, index) =>
      examplePromo({
        category: `Categoría ${index + 1}`,
        merchant: `Comercio de ejemplo ${index + 1}`,
      }),
    );
    const specific = examplePromo({
      category: 'Específica',
      merchant: 'Comercio específico de ejemplo',
      product: 'Visa Infinite Agrícola',
      eligibility: {
        all_cards: false,
        bank_credit_cards: false,
        products: ['Visa Infinite Agrícola'],
        text: 'Visa Infinite Agrícola',
      },
    });
    const card = { bank: 'Banco Agrícola', product: 'Otra tarjeta de crédito Agrícola' };

    expect(creditPromos.every((promo) => promo.example === true)).toBe(true);
    expect(specific.example).toBe(true);
    expect(canonicalProduct(card.bank, card.product)).toBe('Otra tarjeta de crédito Agrícola');
    expect(promoAppliesToCard(specific, card)).toBe(false);
    expect(
      promoAppliesToCard(
        examplePromo({
          category: 'Todas',
          merchant: 'Todas de ejemplo',
          eligibility: { all_cards: true, bank_credit_cards: false, products: [], text: 'todas las tarjetas' },
        }),
        card,
      ),
    ).toBe(true);

    const plan = calculatePlan({
      rules: [...creditPromos, specific],
      cards: [card],
      amounts: {},
      today: '2026-12-29',
      horizonDays: 1,
    });

    expect(plan.purchases).toHaveLength(7);
    expect(plan.purchases.every((purchase) => purchase.example)).toBe(true);
    expect(plan.purchases.map((purchase) => purchase.merchant).sort()).toEqual(
      creditPromos.map((promo) => promo.merchant).sort(),
    );
    expect(plan.purchases.some((purchase) => purchase.merchant === specific.merchant)).toBe(false);
  });
});
