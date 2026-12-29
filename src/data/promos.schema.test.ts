import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PromoDataset, PromoRule } from '../../data/schema/promo';
import { calculatePlan } from '../calculator';
import { normalizeRule } from './normalize';

const PROMOS_PATH = resolve('data/promos.json');
const PRODUCTS_PATH = resolve('data/products.json');
const SCHEMA_PATH = resolve('data/schema/promo.schema.json');

const PRIOR_STEPS = new Set(['reportar', 'inscribirse', 'activar', 'appointment', 'code', null]);
const CAP_PERIODS = new Set(['transaction', 'day', 'week', 'month', 'promo', 'card']);
const WEEKDAYS = new Set(['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']);

function validateRow(row: PromoRule, index: number): string[] {
  const errors: string[] = [];
  const required = [
    'bank',
    'product',
    'category',
    'merchant',
    'percent',
    'minimum',
    'days',
    'valid_from',
    'valid_to',
    'prior_step',
    'exclusions',
    'source_url',
    'retrieved_at',
  ] as const;
  for (const key of required) {
    if (!(key in row)) errors.push(`row ${index}: missing ${key}`);
  }
  if (!PRIOR_STEPS.has(row.prior_step)) errors.push(`row ${index}: prior_step`);
  if (row.prior_step_timing != null && row.prior_step_timing !== 'before' && row.prior_step_timing !== 'after') {
    errors.push(`row ${index}: prior_step_timing`);
  }
  const normalized = normalizeRule(row);
  if (normalized.caps.some((cap) => !CAP_PERIODS.has(cap.period))) errors.push(`row ${index}: caps`);
  if (!Array.isArray(row.days) || row.days.some((day) => !WEEKDAYS.has(day))) errors.push(`row ${index}: days`);
  if (!row.source_url || !row.retrieved_at) errors.push(`row ${index}: source`);
  return errors;
}

describe('verified dataset', () => {
  it('loads data/promos.json, validates every row, and runs the calculator', () => {
    if (!existsSync(PROMOS_PATH)) {
      return;
    }
    const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')) as {
      $defs: { promo: { properties: Record<string, unknown> } };
    };
    expect(schema.$defs.promo.properties.caps).toBeTruthy();
    expect(schema.$defs.promo.properties.eligibility).toBeTruthy();
    expect(schema.$defs.promo.properties.prior_step_timing).toBeTruthy();

    const dataset = JSON.parse(readFileSync(PROMOS_PATH, 'utf8')) as PromoDataset;
    expect(dataset.example).toBe(false);
    expect(dataset.promos.length).toBeGreaterThan(0);

    const errors = dataset.promos.flatMap((row, index) => validateRow(row, index));
    expect(errors).toEqual([]);

    const cards = [
      ...new Map(
        dataset.promos.map((row) => [`${row.bank}::${row.product}`, { bank: row.bank, product: row.product }]),
      ).values(),
    ];
    const plan = calculatePlan({
      rules: dataset.promos.map((row) => normalizeRule(row)),
      cards,
      amounts: {},
      today: '2026-12-29',
    });
    expect(plan.today).toBe('2026-12-29');
    expect(Array.isArray(plan.purchases)).toBe(true);
  });

  it('accepts an optional products.json catalog', () => {
    if (!existsSync(PRODUCTS_PATH)) {
      return;
    }
    const file = JSON.parse(readFileSync(PRODUCTS_PATH, 'utf8')) as {
      products: Array<{ bank: string; name: string; aliases: string[]; type: string }>;
    };
    expect(Array.isArray(file.products)).toBe(true);
    for (const product of file.products) {
      expect(product.bank.length).toBeGreaterThan(0);
      expect(product.name.length).toBeGreaterThan(0);
      expect(Array.isArray(product.aliases)).toBe(true);
      expect(product.type === 'credit' || product.type === 'debit').toBe(true);
    }
  });
});
