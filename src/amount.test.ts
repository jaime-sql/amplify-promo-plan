import { describe, expect, it } from 'vitest';
import { parsePurchaseAmount } from './amount';

describe('purchase amount', () => {
  it('rejects zero and negative amounts without flipping the sign', () => {
    expect(parsePurchaseAmount('0')).toEqual({ ok: false, reason: 'not_positive' });
    expect(parsePurchaseAmount('-12')).toEqual({ ok: false, reason: 'not_positive' });
    expect(parsePurchaseAmount('-0.5')).toEqual({ ok: false, reason: 'not_positive' });
  });

  it('caps the amount at 100000 and rounds to 2 decimals', () => {
    expect(parsePurchaseAmount('100000.01')).toEqual({ ok: false, reason: 'too_large' });
    expect(parsePurchaseAmount('100000')).toEqual({ ok: true, value: 100000 });
    expect(parsePurchaseAmount('12.345')).toEqual({ ok: true, value: 12.35 });
    expect(parsePurchaseAmount('12.344')).toEqual({ ok: true, value: 12.34 });
  });
});
