import { afterEach, describe, expect, it } from 'vitest';
import { calculatePlan } from '../calculator/calculate';
import { canonicalProduct, promoAppliesToCard, registerCatalogAliases } from './aliases';
import { buildCatalog } from './catalog';
import { verifiedFaceSrc } from './faces';

describe('product aliases', () => {
  it('maps the three exact aliases only within the same bank', () => {
    expect(canonicalProduct('Promerica', 'Visa Libre Gold')).toBe('Promerica Libre Gold');
    expect(canonicalProduct('BAC', 'Visa Clásica')).toBe('BAC Clásica');
    expect(canonicalProduct('BAC', 'Clásica Visa')).toBe('BAC Clásica');
    expect(canonicalProduct('Banco Cuscatlán', 'Cash Back')).toBe('Cuscatlán Cash Back');
    expect(canonicalProduct('Promerica', 'Promerica Libre Gold Visa')).toBe('Promerica Libre Gold');
    expect(canonicalProduct('BAC', 'BAC Visa Clásica')).toBe('BAC Clásica');
    expect(canonicalProduct('Banco Cuscatlán', 'Cuscatlán Cash Back Mastercard')).toBe('Cuscatlán Cash Back');
  });

  it('does not apply an alias to the wrong bank', () => {
    expect(canonicalProduct('BAC', 'Visa Libre Gold')).toBe('Visa Libre Gold');
    expect(canonicalProduct('Promerica', 'Visa Clasica')).toBe('Visa Clasica');
    expect(canonicalProduct('Banco Cuscatlán', 'Cash Back Mastercard')).toBe('Cash Back Mastercard');
    expect(canonicalProduct('Banco Agrícola', 'Cash Back')).toBe('Cash Back');
    expect(canonicalProduct('Cuscatlán', 'Visa Clásica')).toBe('Visa Clásica');
    expect(canonicalProduct('Cuscatlán', 'Clásica Visa')).toBe('Clásica Visa');
    expect(canonicalProduct('Promerica', 'Clásica Visa')).toBe('Clásica Visa');
  });
});

describe('card fronts', () => {
  it('uses the plain template for every card, including the old saved names', () => {
    expect(verifiedFaceSrc('Promerica', 'Visa Libre Gold')).toBeNull();
    expect(verifiedFaceSrc('Promerica', 'Promerica Libre Gold')).toBeNull();
    expect(verifiedFaceSrc('Promerica', 'Promerica Libre Gold Visa')).toBeNull();
    expect(verifiedFaceSrc('BAC', 'Visa Clásica')).toBeNull();
    expect(verifiedFaceSrc('BAC', 'Clásica Visa')).toBeNull();
    expect(verifiedFaceSrc('Cuscatlán', 'Cash Back')).toBeNull();
    expect(verifiedFaceSrc('Cuscatlán', 'Visa Clásica')).toBeNull();
  });

  it('uses the plain template for a generic credit card', () => {
    expect(verifiedFaceSrc('Banco Agrícola', 'Otra tarjeta de crédito Agrícola')).toBeNull();
    expect(verifiedFaceSrc('Promerica', 'Otra tarjeta de crédito Promerica')).toBeNull();
  });
});

describe('eligibility', () => {
  const card = { bank: 'Promerica', product: 'Promerica Libre Gold' };

  it('applies when all_cards is true', () => {
    expect(
      promoAppliesToCard(
        {
          bank: 'Promerica',
          eligibility: { all_cards: true, products: [], text: 'todas las tarjetas' },
        },
        card,
      ),
    ).toBe(true);
  });

  it('applies when products contains the picked product or its bank alias', () => {
    expect(
      promoAppliesToCard(
        {
          bank: 'Promerica',
          eligibility: { all_cards: false, products: ['Visa Libre Gold'], text: 'Visa Libre Gold' },
        },
        card,
      ),
    ).toBe(true);
    expect(
      promoAppliesToCard(
        {
          bank: 'Promerica',
          eligibility: {
            all_cards: false,
            products: ['Promerica Libre Gold Visa'],
            text: 'Promerica Libre Gold Visa',
          },
        },
        { bank: 'Promerica', product: 'Visa Libre Gold' },
      ),
    ).toBe(true);
  });

  it('does not apply unclear eligibility or a product from another card', () => {
    expect(
      promoAppliesToCard(
        {
          bank: 'Promerica',
          eligibility: { all_cards: false, products: [], text: '' },
        },
        card,
      ),
    ).toBe(false);
    expect(
      promoAppliesToCard(
        {
          bank: 'Promerica',
          eligibility: { all_cards: false, products: ['Otra tarjeta'], text: 'Otra tarjeta' },
        },
        card,
      ),
    ).toBe(false);
    expect(
      promoAppliesToCard(
        {
          bank: 'Cuscatlán',
          eligibility: { all_cards: false, products: ['Visa Clásica'], text: 'Visa Clásica' },
        },
        { bank: 'Cuscatlán', product: 'Cuscatlán Cash Back Mastercard' },
      ),
    ).toBe(false);
  });

  it('applies bank_credit_cards to a same-bank credit card only', () => {
    const promo = {
      bank: 'Promerica',
      eligibility: {
        all_cards: false,
        bank_credit_cards: true,
        products: [],
        text: 'tarjetas de crédito Promerica',
      },
    };
    expect(promoAppliesToCard(promo, { bank: 'Promerica', product: 'Promerica Libre Gold' })).toBe(true);
    expect(promoAppliesToCard(promo, { bank: 'Promerica', product: 'Promerica Libre Gold Visa' })).toBe(true);
    expect(promoAppliesToCard(promo, { bank: 'BAC', product: 'BAC Clásica' })).toBe(false);
    registerCatalogAliases([
      { bank: 'Promerica', name: 'Promerica Débito', aliases: [], type: 'debit' },
    ]);
    expect(promoAppliesToCard(promo, { bank: 'Promerica', product: 'Promerica Débito' })).toBe(false);
    registerCatalogAliases([]);
  });

  it('shows the credit-card note and keeps the original eligibility text', () => {
    const plan = calculatePlan({
      rules: [
        {
          bank: 'Promerica',
          product: 'Tarjetas de crédito',
          category: 'Súper',
          merchant: 'Súper de prueba',
          percent: 20,
          caps: [],
          eligibility: {
            all_cards: false,
            bank_credit_cards: true,
            products: [],
            text: 'Válido en tarjetas de crédito del banco',
          },
          minimum: null,
          days: [],
          valid_from: '2026-12-01',
          valid_to: '2027-01-31',
          prior_step: null,
          exclusions: [],
          source_url: 'https://example.invalid/test',
          retrieved_at: '2026-12-29T00:00:00Z',
        },
      ],
      cards: [card],
      amounts: { Súper: 40 },
      today: '2026-12-29',
      horizonDays: 1,
    });
    expect(plan.hero?.creditCardNote).toBe('Aplica a tarjetas de crédito Promerica');
    expect(plan.hero?.eligibilityText).toBe('Válido en tarjetas de crédito del banco');
  });

  it('does not schedule a promo whose eligibility does not cover the picked card', () => {
    const plan = calculatePlan({
      rules: [
        {
          bank: 'Promerica',
          product: 'Tarjetas de Crédito',
          category: 'Súper',
          merchant: 'Súper de prueba',
          percent: 20,
          caps: [],
          eligibility: { all_cards: false, products: [], text: '' },
          minimum: null,
          days: [],
          valid_from: '2026-12-01',
          valid_to: '2027-01-31',
          prior_step: null,
          exclusions: [],
          source_url: 'https://example.invalid/test',
          retrieved_at: '2026-12-29T00:00:00Z',
        },
      ],
      cards: [card],
      amounts: { Súper: 40 },
      today: '2026-12-29',
      horizonDays: 1,
    });
    expect(plan.purchases).toHaveLength(0);
  });
});

describe('product catalog', () => {
  afterEach(() => {
    registerCatalogAliases([]);
  });

  it('uses the built-in verified products and generic credit cards when products.json is absent', () => {
    const catalog = buildCatalog([], null);
    expect(catalog.map((bank) => [bank.bank, bank.products])).toEqual([
      ['Promerica', ['Promerica Libre Gold', 'Otra tarjeta de crédito Promerica']],
      ['BAC', ['BAC Clásica', 'Otra tarjeta de crédito BAC']],
      ['Cuscatlán', ['Cuscatlán Cash Back', 'Otra tarjeta de crédito Cuscatlán']],
      ['Banco Agrícola', ['Otra tarjeta de crédito Agrícola']],
    ]);
  });

  it('lists each bank with its verified product first and its generic credit card after it', () => {
    const catalog = buildCatalog([], [
      { bank: 'Banco Agrícola', name: 'Otra tarjeta de crédito Agrícola', aliases: [], type: 'credit' },
      { bank: 'Cuscatlán', name: 'Otra tarjeta de crédito Cuscatlán', aliases: [], type: 'credit' },
      { bank: 'BAC', name: 'Otra tarjeta de crédito BAC', aliases: [], type: 'credit' },
      { bank: 'Promerica', name: 'Otra tarjeta de crédito Promerica', aliases: [], type: 'credit' },
      { bank: 'Cuscatlán', name: 'Cuscatlán Cash Back', aliases: ['Cash Back', 'Cuscatlán Cash Back Mastercard'], type: 'credit' },
      { bank: 'BAC', name: 'BAC Clásica', aliases: ['Visa Clásica', 'Clásica Visa', 'BAC Visa Clásica'], type: 'credit' },
      { bank: 'Promerica', name: 'Promerica Libre Gold', aliases: ['Visa Libre Gold', 'Promerica Libre Gold Visa'], type: 'credit' },
    ]);
    expect(catalog.map((bank) => bank.products)).toEqual([
      ['Promerica Libre Gold', 'Otra tarjeta de crédito Promerica'],
      ['BAC Clásica', 'Otra tarjeta de crédito BAC'],
      ['Cuscatlán Cash Back', 'Otra tarjeta de crédito Cuscatlán'],
      ['Otra tarjeta de crédito Agrícola'],
    ]);
  });

  it('reads products.json when that catalog is present', () => {
    const catalog = buildCatalog([], [
      { bank: 'Banco Agrícola', name: 'Visa Infinite', aliases: ['Infinite'], type: 'credit' },
    ]);
    expect(catalog).toEqual([{ bank: 'Banco Agrícola', products: ['Visa Infinite'] }]);
    expect(canonicalProduct('Banco Agrícola', 'Infinite')).toBe('Visa Infinite');
  });
});
