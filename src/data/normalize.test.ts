import { describe, expect, it } from 'vitest';
import type { PromoRule } from '../../data/schema/promo';
import { capsOf, eligibilityOf, normalizeRule, resolvePriorStepTiming } from './normalize';

const base = {
  bank: 'Promerica',
  product: 'Promerica Libre Gold Visa',
  category: 'Súper',
  merchant: 'Súper de prueba',
  percent: 20,
  minimum: null,
  days: [],
  valid_from: '2026-12-01',
  valid_to: '2027-01-31',
  prior_step: 'reportar',
  exclusions: [],
  source_url: 'https://example.invalid/test',
  retrieved_at: '2026-12-29T00:00:00Z',
} as PromoRule;

describe('normalize', () => {
  it('treats a missing caps field as a legacy cap, and a missing cap as no cap', () => {
    expect(capsOf({ cap: 10, cap_period: 'month' })).toEqual([{ amount: 10, period: 'month' }]);
    expect(capsOf({})).toEqual([]);
    expect(capsOf({ caps: [] })).toEqual([]);
  });

  it('treats missing eligibility as unclear', () => {
    expect(eligibilityOf({})).toEqual({ all_cards: false, bank_credit_cards: false, products: [], text: '' });
    expect(eligibilityOf({ eligibility: { all_cards: false, products: [], text: 'x' } }).bank_credit_cards).toBe(false);
  });

  it('defaults prior_step_timing when the field is absent', () => {
    expect(resolvePriorStepTiming('reportar')).toBe('after');
    expect(resolvePriorStepTiming('inscribirse')).toBe('before');
    expect(resolvePriorStepTiming('activar')).toBe('before');
    expect(resolvePriorStepTiming('appointment')).toBe('before');
    expect(resolvePriorStepTiming('code')).toBe('before');
    expect(normalizeRule(base).prior_step_timing).toBe('after');
  });
});
