import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProductCatalogFile } from '../data/schema/promo';
import { canonicalProduct, EXAMPLE_PRODUCTS, registerCatalogAliases } from './cards/aliases';
import { VERIFIED_FACES } from './cards/faces';
import { en } from './i18n/en';
import { es } from './i18n/es';

const MARK = /visa|mastercard/i;

describe('no third-party card marks in the UI', () => {
  it('maps no card faces and ships no files under public/card-faces', () => {
    expect(Object.keys(VERIFIED_FACES)).toEqual([]);
    const dir = resolve('public/card-faces');
    const files = existsSync(dir) ? readdirSync(dir) : [];
    expect(files).toEqual([]);
  });

  it('keeps Visa and Mastercard out of UI display strings', () => {
    const ui = [...Object.values(es), ...Object.values(en)];
    const products = existsSync(resolve('data/products.json'))
      ? (JSON.parse(readFileSync(resolve('data/products.json'), 'utf8')) as ProductCatalogFile).products
      : EXAMPLE_PRODUCTS;
    const display = [
      ...ui,
      ...products.map((product) => product.name),
      ...EXAMPLE_PRODUCTS.map((product) => product.name),
    ];
    expect(display.filter((text) => MARK.test(text))).toEqual([]);
  });

  it('still resolves a card saved under an old product name', () => {
    const products = (JSON.parse(readFileSync(resolve('data/products.json'), 'utf8')) as ProductCatalogFile).products;
    const names = products.map((product) => product.name);
    expect(names).toContain('Cuscatlán Cash Back');
    expect(names).toContain('BAC Clásica');
    expect(names).toContain('Promerica Libre Gold');
    const aliases = products.flatMap((product) => product.aliases);
    expect(aliases).toEqual(expect.arrayContaining(['Cuscatlán Cash Back Mastercard', 'BAC Visa Clásica', 'Promerica Libre Gold Visa']));
    registerCatalogAliases(products);
    expect(canonicalProduct('Banco Cuscatlán', 'Cuscatlán Cash Back Mastercard')).toBe('Cuscatlán Cash Back');
    expect(canonicalProduct('BAC Credomatic', 'BAC Visa Clásica')).toBe('BAC Clásica');
    expect(canonicalProduct('Promerica', 'Promerica Libre Gold Visa')).toBe('Promerica Libre Gold');
    registerCatalogAliases([]);
  });
});
