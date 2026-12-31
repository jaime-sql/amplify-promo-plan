import { describe, expect, it } from 'vitest';
import { alsoTodayPreview } from './alsoToday';

describe('also today preview', () => {
  it('dedupes merchants, keeps the top savings, and caps the list at 3', () => {
    const preview = alsoTodayPreview([
      { merchant: 'Los Ranchos', savings: 22.5 },
      { merchant: 'Los Ranchos', savings: 10 },
      { merchant: 'Body Impact', savings: 20 },
      { merchant: 'LUHO', savings: 10 },
      { merchant: 'Payless', savings: 8 },
      { merchant: 'Pizza', savings: 4.5 },
    ]);
    expect(preview.shown).toEqual([
      { merchant: 'Los Ranchos', savings: 22.5 },
      { merchant: 'Body Impact', savings: 20 },
      { merchant: 'LUHO', savings: 10 },
    ]);
    expect(preview.more).toBe(2);
  });

  it('dedupes by promo id when the id is present', () => {
    const preview = alsoTodayPreview([
      { merchant: 'Body Impact', savings: 20, dedupeKey: 'body-50' },
      { merchant: 'Body Impact', savings: 10, dedupeKey: 'body-25' },
      { merchant: 'Body Impact', savings: 4, dedupeKey: 'body-10' },
      { merchant: 'Los Ranchos', savings: 22.5 },
    ]);
    expect(preview.shown.map((item) => item.dedupeKey ?? item.merchant)).toEqual(['Los Ranchos', 'body-50', 'body-25']);
    expect(preview.more).toBe(1);
  });
});
