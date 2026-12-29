import { describe, expect, it } from 'vitest';
import fixtures from './__fixtures__/calculator_cases.json';
import {
  evaluatePurchaseSequence,
  type SequencePromo,
  type SequencePurchase,
} from './sequence';

interface FixtureCap {
  amount_usd: number;
  period: SequencePromo['cap'] extends infer C ? (C extends { period: infer P } ? P : never) : never;
}

interface FixturePromo {
  id: string;
  percent: number;
  cap: FixtureCap | null;
  minimum: number | null;
  days: number[] | null;
  valid_from: string | null;
  valid_to: string | null;
  prior_step: { type: string; text: string | null } | null;
}

interface FixtureCase {
  id: string;
  name: string;
  input: {
    promos: FixturePromo[];
    purchases: SequencePurchase[];
  };
  expected: {
    purchases: Array<{
      selected_promo_id: string | null;
      savings_usd: number;
      evaluations: Record<
        string,
        {
          savings_usd: number;
          reason: string;
          show_prior_step: boolean;
          conditional_savings_usd: number | null;
        }
      >;
    }>;
    total_savings_usd: number;
  };
}

function adaptPromo(promo: FixturePromo): SequencePromo {
  return {
    id: promo.id,
    percent: promo.percent,
    cap: promo.cap,
    minimum: promo.minimum,
    days: promo.days,
    valid_from: promo.valid_from,
    valid_to: promo.valid_to,
    prior_step: promo.prior_step,
  };
}

const cases = (fixtures as { cases: FixtureCase[] }).cases;

describe('calculator fixture cases', () => {
  it('loads 31 synthetic cases and never treats them as app data', () => {
    expect((fixtures as { fixture_only: boolean }).fixture_only).toBe(true);
    expect(cases).toHaveLength(31);
  });

  for (const fixture of cases) {
    it(`${fixture.id}: ${fixture.name}`, () => {
      const actual = evaluatePurchaseSequence(
        fixture.input.promos.map(adaptPromo),
        fixture.input.purchases,
      );
      expect(actual).toEqual(fixture.expected);
    });
  }
});
