import { describe, expect, it } from 'vitest';
import { formatCalendarDate, formatDayLong, formatDayShort } from './dates';

describe('date formats', () => {
  it('writes English weekday dates as Monday, Jan 4', () => {
    expect(formatDayLong('2027-01-04', 'en')).toBe('Monday, Jan 4');
    expect(formatDayShort('2027-01-04', 'en')).toBe('Mon, Jan 4');
  });

  it('writes calendar dates without ISO order', () => {
    expect(formatCalendarDate('2026-09-22', 'es')).toBe('22 sep 2026');
    expect(formatCalendarDate('2026-09-22', 'en')).toBe('Sep 22, 2026');
    expect(formatCalendarDate('2026-12-29T00:44:34-06:00', 'es')).toBe('29 dic 2026');
    expect(formatCalendarDate('2026-12-29T00:44:34-06:00', 'en')).toBe('Dec 29, 2026');
  });
});
