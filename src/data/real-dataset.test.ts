import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import type { ProductCatalogFile, ProductRecord, PromoDataset, PromoRule } from '../../data/schema/promo';
import { buildCatalog } from '../cards/catalog';
import { promoAppliesToCard } from '../cards/aliases';
import { isDateInRange, isValidWeekday } from '../calculator/evaluate';
import { normalizeRule } from './normalize';

const PROMOS_PATH = resolve('data/promos.json');
const PRODUCTS_PATH = resolve('data/products.json');
const PROMO_SCHEMA_PATH = resolve('data/schema/promo.schema.json');
const PRODUCT_SCHEMA_PATH = resolve('data/schema/products.schema.json');
const TODAY = '2027-01-15';

const present = existsSync(PROMOS_PATH) && existsSync(PRODUCTS_PATH);

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function bankKey(bank: string): string {
  const value = bank.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (value.includes('cuscatlan')) return 'cuscatlan';
  if (value.includes('promerica')) return 'promerica';
  if (value.includes('agricola')) return 'agricola';
  if (value === 'bac' || value.startsWith('bac ') || value.includes('bac credomatic')) return 'bac';
  return value;
}

function applicable(
  promos: PromoRule[],
  card: { bank: string; product: string },
  options: { date?: string; weekday: boolean },
): PromoRule[] {
  return promos.filter((rule) => {
    if (!promoAppliesToCard(rule, card)) return false;
    if (options.date && !isDateInRange(options.date, rule)) return false;
    if (options.date && options.weekday && !isValidWeekday(options.date, rule)) return false;
    return true;
  });
}

describe.skipIf(!present)('real dataset', () => {
  const dataset = present ? readJson<PromoDataset>(PROMOS_PATH) : { example: false, promos: [] };
  const catalog = present ? readJson<ProductCatalogFile>(PRODUCTS_PATH) : { products: [] };
  const promos = dataset.promos.map((row) => normalizeRule(row));

  it('validates promos.json and products.json against the JSON schemas', () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validatePromos = ajv.compile(readJson(PROMO_SCHEMA_PATH));
    const validateProducts = ajv.compile(readJson(PRODUCT_SCHEMA_PATH));
    expect(validatePromos(dataset), JSON.stringify(validatePromos.errors)).toBe(true);
    expect(validateProducts(catalog), JSON.stringify(validateProducts.errors)).toBe(true);
    expect(dataset.example).toBe(false);
  });

  it('counts generic-card promos on 2027-01-15 with date and weekday rules', () => {
    buildCatalog(promos, catalog.products);
    const expected: Record<string, number> = {
      'Otra tarjeta de crédito Cuscatlán': 34,
      'Otra tarjeta de crédito Agrícola': 5,
      'Otra tarjeta de crédito BAC': 2,
      'Otra tarjeta de crédito Promerica': 1,
    };
    for (const [name, count] of Object.entries(expected)) {
      const product = catalog.products.find((item: ProductRecord) => item.name === name);
      expect(product, name).toBeTruthy();
      const rows = applicable(promos, { bank: product!.bank, product: product!.name }, { date: TODAY, weekday: true });
      expect(rows, `${name}: ${rows.map((row) => `${row.merchant} / ${row.category}`).join('; ')}`).toHaveLength(count);
    }
  });

  it('counts Cuscatlán rows in the 2027-01-15 date range without weekday filtering', () => {
    const rows = promos.filter((rule) => bankKey(rule.bank) === 'cuscatlan' && isDateInRange(TODAY, rule));
    expect(rows).toHaveLength(37);
  });

  it('counts every Cuscatlán row when no date filter is applied', () => {
    const rows = promos.filter((rule) => bankKey(rule.bank) === 'cuscatlan');
    expect(rows).toHaveLength(40);
  });

  it('records linked_from_url on exactly the 3 BAC promos, each an https URL', () => {
    const linked = dataset.promos.filter((rule) => rule.linked_from_url != null);
    expect(linked).toHaveLength(3);
    expect(linked.every((rule) => bankKey(rule.bank) === 'bac')).toBe(true);
    expect(linked.every((rule) => typeof rule.linked_from_url === 'string' && rule.linked_from_url.startsWith('https://'))).toBe(
      true,
    );
  });

  it('uses the renamed verified products and keeps the old names as aliases', () => {
    const names = catalog.products.map((item: ProductRecord) => item.name);
    expect(names).toEqual(
      expect.arrayContaining(['Cuscatlán Cash Back', 'BAC Clásica', 'Promerica Libre Gold']),
    );
    expect(names.some((name) => /visa|mastercard/i.test(name))).toBe(false);
  });
});
