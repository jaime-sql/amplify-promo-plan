import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProductCatalogFile, PromoDataset, PromoRule, SelectedCard } from '../../data/schema/promo';
import { buildCatalog } from '../cards/catalog';
import { normalizeRule } from '../data/normalize';
import { DEFAULT_AMOUNTS } from '../storage';
import { calculatePlan } from './calculate';

function exampleRule(partial: Partial<PromoRule> & Pick<PromoRule, 'merchant' | 'percent'>): PromoRule {
  return normalizeRule({
    bank: 'Banco de ejemplo',
    product: 'Tarjeta de ejemplo',
    category: 'ropa',
    caps: [],
    eligibility: { all_cards: true, products: [], text: 'todas' },
    minimum: null,
    days: [],
    valid_from: '2026-12-01',
    valid_to: '2027-01-31',
    prior_step: null,
    exclusions: [],
    source_url: 'https://example.invalid/weekly',
    retrieved_at: '2026-12-31T00:00:00Z',
    example: true,
    ...partial,
  });
}

const CARD: SelectedCard = { bank: 'Banco de ejemplo', product: 'Tarjeta de ejemplo' };

describe('weekly total', () => {
  it('counts one purchase per category and does not sum the alternatives', () => {
    const plan = calculatePlan({
      rules: [
        exampleRule({ merchant: 'Tienda A', percent: 10, category: 'ropa' }),
        exampleRule({ merchant: 'Tienda B', percent: 25, category: 'ropa' }),
        exampleRule({ merchant: 'Café A', percent: 20, category: 'cafeteria' }),
      ],
      cards: [CARD],
      amounts: { ropa: 100, cafeteria: 50 },
      today: '2026-12-31',
      horizonDays: 2,
    });
    const ropaRows = plan.purchases.filter((item) => item.category === 'ropa');
    expect(ropaRows.length).toBeGreaterThan(1);
    expect(plan.bestPurchaseIds).toHaveLength(2);
    expect(plan.totalSavings).toBe(35);
    const alternativeSavings = plan.purchases
      .filter((item) => !plan.bestPurchaseIds.includes(item.id))
      .reduce((sum, item) => sum + item.savings, 0);
    expect(alternativeSavings).toBeGreaterThan(0);
    expect(plan.totalSavings).not.toBe(plan.purchases.reduce((sum, item) => sum + item.savings, 0));
  });
});

const PROMOS_PATH = resolve('data/promos.json');
const PRODUCTS_PATH = resolve('data/products.json');

describe.skipIf(!existsSync(PROMOS_PATH) || !existsSync(PRODUCTS_PATH))('real weekly total', () => {
  it('keeps the Cuscatlán Cash Back week far below the old summed total', () => {
    const dataset = JSON.parse(readFileSync(PROMOS_PATH, 'utf8')) as PromoDataset;
    const catalog = JSON.parse(readFileSync(PRODUCTS_PATH, 'utf8')) as ProductCatalogFile;
    const promos = dataset.promos.map((row) => normalizeRule(row));
    buildCatalog(promos, catalog.products);
    const plan = calculatePlan({
      rules: promos,
      cards: [{ bank: 'Banco Cuscatlán', product: 'Cuscatlán Cash Back' }],
      amounts: DEFAULT_AMOUNTS,
      today: '2026-12-31',
    });
    const categories = new Set(plan.purchases.filter((item) => plan.bestPurchaseIds.includes(item.id)).map((item) => item.category));
    expect(plan.bestPurchaseIds).toHaveLength(categories.size);
    expect(plan.totalSavings).toBeLessThan(1557.25);
    // 2026-12-31, default amounts: belleza 8 + cafeteria 2.50 + calzado 8 + gimnasio 20
    // + hogar 8 + hoteles 4 + otros 4 + restaurantes 22.50 + ropa 12 = 89.
    expect(plan.totalSavings).toBe(89);
  });
});
