import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PromoDataset, PromoRule } from '../../data/schema/promo';
import { normalizeRule } from '../data/normalize';
import { bestDayWeek, bestDayVerdict } from './bestDay';
import { evaluatePromo } from './evaluate';

function exampleRule(partial: Partial<PromoRule>): PromoRule {
  return normalizeRule({
    bank: 'Banco de ejemplo',
    product: 'Tarjeta de ejemplo',
    category: 'otros',
    merchant: 'Comercio de ejemplo',
    percent: 20,
    caps: [],
    eligibility: { all_cards: true, products: [], text: 'todas' },
    minimum: null,
    days: [],
    valid_from: '2026-12-01',
    valid_to: '2027-12-31',
    prior_step: null,
    exclusions: ['Texto de ejemplo'],
    source_url: 'https://example.invalid/best-day',
    retrieved_at: '2026-12-31T00:00:00Z',
    example: true,
    ...partial,
  });
}

describe('best day week', () => {
  it('always returns the next 7 real dates', () => {
    const cells = bestDayWeek(exampleRule({}), 50, '2027-01-18');
    expect(cells).toHaveLength(7);
    expect(cells.map((cell) => cell.date)).toEqual([
      '2027-01-18',
      '2027-01-19',
      '2027-01-20',
      '2027-01-21',
      '2027-01-22',
      '2027-01-23',
      '2027-01-24',
    ]);
  });

  it('zeros a single excluded date and a range that spans dates', () => {
    const rule = exampleRule({
      excluded_dates: [
        { from: '2027-01-20', to: '2027-01-20' },
        { from: '2027-01-22', to: '2027-01-24' },
      ],
    });
    const cells = bestDayWeek(rule, 50, '2027-01-18');
    expect(cells.map((cell) => cell.savings)).toEqual([10, 10, 0, 10, 0, 0, 0]);
    expect(evaluatePromo(rule, 50, '2027-01-23').savings).toBe(0);
  });

  it('shows ? on unparsed blackout days and still zeros excluded dates', () => {
    const rule = exampleRule({
      blackout_unparsed: true,
      excluded_dates: [{ from: '2027-02-10', to: '2027-02-10' }],
    });
    const cells = bestDayWeek(rule, 50, '2027-02-08');
    expect(cells.find((cell) => cell.date === '2027-02-10')).toMatchObject({ savings: 0, unparsed: false });
    expect(cells.filter((cell) => cell.date !== '2027-02-10').every((cell) => cell.unparsed && cell.savings == null)).toBe(
      true,
    );
  });

  it('applies a transaction cap and a minimum on each day', () => {
    const capped = exampleRule({
      percent: 50,
      caps: [{ amount: 8, period: 'transaction' }],
      days: ['lunes'],
    });
    const monday = bestDayWeek(capped, 40, '2027-01-18');
    expect(monday[0].savings).toBe(8);
    expect(monday.slice(1).every((cell) => cell.savings === 0)).toBe(true);

    const minimum = exampleRule({ minimum: 60, days: ['lunes', 'martes'] });
    const below = bestDayWeek(minimum, 40, '2027-01-18');
    expect(below.every((cell) => cell.savings === 0)).toBe(true);
    const above = bestDayWeek(minimum, 80, '2027-01-18');
    expect(above[0].savings).toBe(16);
    expect(above[1].savings).toBe(16);
  });

  it('builds the Monday or Tuesday verdict', () => {
    const cells = bestDayWeek(
      exampleRule({ percent: 25, days: ['lunes', 'martes'] }),
      100,
      '2027-01-18',
    );
    expect(bestDayVerdict(cells, 'es')).toBe('Pagá el lunes o martes: ahorrás $25.\nEl miércoles: $0.');
    expect(bestDayVerdict(cells, 'en')).toBe('Pay Monday or Tuesday: save $25.\nWednesday: $0.');
  });
});

const PROMOS_PATH = resolve('data/promos.json');

describe.skipIf(!existsSync(PROMOS_PATH))('real best-day cases', () => {
  const promos = (JSON.parse(readFileSync(PROMOS_PATH, 'utf8')) as PromoDataset).promos.map((row) => normalizeRule(row));

  function merchant(name: string): PromoRule {
    const rule = promos.find((row) => row.merchant === name);
    expect(rule, name).toBeTruthy();
    return rule!;
  }

  it('shows April Store at $100 as $25, $25, then $0 five times, unflagged', () => {
    const rule = merchant('April Store');
    expect(rule.blackout_unparsed).toBe(false);
    const cells = bestDayWeek(rule, 100, '2027-01-18');
    expect(cells.map((cell) => cell.savings)).toEqual([25, 25, 0, 0, 0, 0, 0]);
    expect(cells.every((cell) => !cell.unparsed)).toBe(true);
  });

  it('shows TOTTO at $0 outside 2027-01-16', () => {
    const rule = merchant('TOTTO');
    const cells = bestDayWeek(rule, 100, '2027-01-12');
    expect(cells.map((cell) => [cell.date, cell.savings])).toEqual([
      ['2027-01-12', 0],
      ['2027-01-13', 0],
      ['2027-01-14', 0],
      ['2027-01-15', 0],
      ['2027-01-16', 30],
      ['2027-01-17', 0],
      ['2027-01-18', 0],
    ]);
  });

  it('shows Súper Marino at $0 on 2027-03-23', () => {
    const rule = merchant('Súper Marino');
    expect(evaluatePromo(rule, 100, '2027-03-23').savings).toBe(0);
    const cells = bestDayWeek(rule, 100, '2027-03-23');
    expect(cells[0]).toMatchObject({ date: '2027-03-23', savings: 0, unparsed: false });
  });

  it("shows Pecke's at $0 on 2027-02-10 and ? on its other valid days", () => {
    const rule = merchant("Pecke's");
    expect(rule.blackout_unparsed).toBe(true);
    // 2027-02-05..02-20 is excluded, so the window starts on 2027-02-04 to include a valid day.
    const cells = bestDayWeek(rule, 100, '2027-02-04');
    expect(cells.find((cell) => cell.date === '2027-02-10')).toMatchObject({ savings: 0, unparsed: false });
    expect(cells.find((cell) => cell.date === '2027-02-04')).toMatchObject({ unparsed: true, savings: null });
    const valid = cells.filter((cell) => cell.date < '2027-02-05');
    expect(valid.length).toBeGreaterThan(0);
    expect(valid.every((cell) => cell.unparsed && cell.savings == null)).toBe(true);
  });
});
