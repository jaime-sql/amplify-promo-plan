import { describe, expect, it } from 'vitest';
import type { PromoRule, SelectedCard } from '../data/schema/promo';
import { bestDayVerdict, bestDayWeek } from './calculator/bestDay';
import { calculatePlan } from './calculator/calculate';
import { normalizeRule } from './data/normalize';
import { t } from './i18n';
import { displayItemScope } from './itemScope';

function rule(partial: Partial<PromoRule> & Pick<PromoRule, 'id' | 'percent'>): PromoRule {
  return normalizeRule({
    bank: 'Banco de ejemplo',
    product: 'Tarjeta de ejemplo',
    category: 'gimnasio',
    merchant: 'Body Impact ejemplo',
    caps: [],
    eligibility: { all_cards: true, products: [], text: 'todas' },
    minimum: null,
    days: [],
    valid_from: '2026-12-01',
    valid_to: '2027-01-31',
    prior_step: null,
    exclusions: ['No aplica en conjunto con otras promociones'],
    source_url: 'https://example.invalid/scope',
    retrieved_at: '2026-12-31T00:00:00Z',
    example: true,
    ...partial,
  });
}

const CARD: SelectedCard = { bank: 'Banco de ejemplo', product: 'Tarjeta de ejemplo' };

describe('item scope', () => {
  const scoped = [
    rule({ id: 'body-50', percent: 50, item_scope: 'solo inscripción anual' }),
    rule({ id: 'body-25', percent: 25, item_scope: 'solo plan Max' }),
    rule({ id: 'body-10', percent: 10, item_scope: 'solo plan Start' }),
  ];

  it('adds $0 for a merchant whose rows are all item-scoped', () => {
    const plan = calculatePlan({
      rules: scoped,
      cards: [CARD],
      amounts: { gimnasio: 40 },
      today: '2026-12-31',
      horizonDays: 1,
    });
    expect(plan.purchases).toHaveLength(3);
    expect(plan.purchases.every((item) => item.itemScope)).toBe(true);
    expect(plan.totalSavings).toBe(0);
    expect(plan.bestPurchaseIds).toEqual([]);
  });

  it('keeps scoped rows out of the verdict line', () => {
    for (const promo of scoped) {
      const cells = bestDayWeek(promo, 40, '2026-12-31');
      expect(cells.some((cell) => cell.best)).toBe(false);
      expect(bestDayVerdict(cells, 'es', promo.item_scope)).toBe('');
      expect(bestDayVerdict(cells, 'en', promo.item_scope)).toBe('');
    }
  });

  it('counts only the unscoped row when a merchant has both', () => {
    const plan = calculatePlan({
      rules: [
        rule({
          id: 'cafe-scoped',
          merchant: 'Café ejemplo',
          category: 'cafeteria',
          percent: 40,
          item_scope: 'solo plan Max',
        }),
        rule({
          id: 'cafe-open',
          merchant: 'Café ejemplo',
          category: 'cafeteria',
          percent: 10,
        }),
      ],
      cards: [CARD],
      amounts: { cafeteria: 50 },
      today: '2026-12-31',
      horizonDays: 1,
    });
    expect(plan.purchases).toHaveLength(2);
    expect(plan.totalSavings).toBe(5);
    expect(plan.bestPurchaseIds).toEqual(['2026-12-31|cafe-open']);
    const open = plan.purchases.find((item) => item.promoId === 'cafe-open');
    const scopedRow = plan.purchases.find((item) => item.promoId === 'cafe-scoped');
    expect(open?.savings).toBe(5);
    expect(scopedRow?.savings).toBe(20);
    const verdict = bestDayVerdict(bestDayWeek(
      rule({ id: 'cafe-open', merchant: 'Café ejemplo', category: 'cafeteria', percent: 10 }),
      50,
      '2026-12-31',
    ), 'es');
    expect(verdict).toContain('$5');
    expect(verdict).not.toContain('$20');
  });

  it('strips a leading solo from the label and keeps the stored scope verbatim', () => {
    const stored = 'solo inscripción anual';
    expect(scoped[0].item_scope).toBe(stored);
    expect(t('es', 'itemScopeOnly', { scope: displayItemScope(stored) })).toBe('Solo: inscripción anual');
    expect(t('en', 'itemScopeOnly', { scope: displayItemScope(stored) })).toBe('Only: inscripción anual');
    expect(displayItemScope('Sólo plan Max')).toBe('plan Max');
    expect(displayItemScope('plan Start')).toBe('plan Start');
  });
});
