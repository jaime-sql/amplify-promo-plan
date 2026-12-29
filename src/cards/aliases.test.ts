import { describe, expect, it } from 'vitest';
import { canonicalProduct, promoAppliesToCard } from './aliases';

describe('product aliases', () => {
  it('maps the three exact aliases only within the same bank', () => {
    expect(canonicalProduct('Promerica', 'Visa Libre Gold')).toBe('Promerica Libre Gold Visa');
    expect(canonicalProduct('BAC', 'Visa Clásica')).toBe('BAC Visa Clásica');
    expect(canonicalProduct('Banco Cuscatlán', 'Cash Back')).toBe('Cuscatlán Cash Back Mastercard');
  });

  it('does not fuzzy-match or apply an alias to the wrong bank', () => {
    expect(canonicalProduct('BAC', 'Visa Libre Gold')).toBe('Visa Libre Gold');
    expect(canonicalProduct('Promerica', 'Visa Clasica')).toBe('Visa Clasica');
    expect(canonicalProduct('Banco Cuscatlán', 'Cash Back Mastercard')).toBe('Cash Back Mastercard');
    expect(canonicalProduct('Banco Agrícola', 'Cash Back')).toBe('Cash Back');
  });

  it('applies a bank-wide promo to any card of that bank', () => {
    expect(
      promoAppliesToCard(
        { bank: 'Banco Cuscatlán', product: 'Tarjetas de Crédito y Débito CUSCATLAN' },
        { bank: 'Cuscatlán', product: 'Cuscatlán Cash Back Mastercard' },
      ),
    ).toBe(true);
    expect(
      promoAppliesToCard(
        { bank: 'Banco Agrícola', product: 'Tarjetas Black e Infinite' },
        { bank: 'Banco Agrícola', product: 'Tarjetas de Crédito y Débito' },
      ),
    ).toBe(false);
  });
});
