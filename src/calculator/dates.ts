import type { WeekdayName } from '../../data/schema/promo';
import { t, type Lang } from '../i18n';
import type { MessageKey } from '../i18n/es';

export const WEEKDAYS: WeekdayName[] = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

/** Parse YYYY-MM-DD as a local calendar date (no UTC shift). */
export function parseISODate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    throw new Error(`Invalid date: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekdayName(date: Date): WeekdayName {
  return WEEKDAYS[date.getDay()];
}

export function compareISODate(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const WEEKDAY_KEYS: Record<WeekdayName, MessageKey> = {
  domingo: 'weekdaySunday',
  lunes: 'weekdayMonday',
  martes: 'weekdayTuesday',
  miércoles: 'weekdayWednesday',
  jueves: 'weekdayThursday',
  viernes: 'weekdayFriday',
  sábado: 'weekdaySaturday',
};

const MONTH_KEYS: MessageKey[] = [
  'monthJan',
  'monthFeb',
  'monthMar',
  'monthApr',
  'monthMay',
  'monthJun',
  'monthJul',
  'monthAug',
  'monthSep',
  'monthOct',
  'monthNov',
  'monthDec',
];

function weekdayLabel(date: Date, lang: Lang): string {
  return t(lang, WEEKDAY_KEYS[weekdayName(date)]);
}

function monthLabel(date: Date, lang: Lang): string {
  return t(lang, MONTH_KEYS[date.getMonth()]);
}

export function formatDayLong(iso: string, lang: Lang = 'es'): string {
  const date = parseISODate(iso);
  if (lang === 'en') return `${weekdayLabel(date, lang)}, ${monthLabel(date, lang)} ${date.getDate()}`;
  return `${weekdayLabel(date, lang)} ${date.getDate()} ${monthLabel(date, lang)}`;
}

export function formatDayShort(iso: string, lang: Lang = 'es'): string {
  const date = parseISODate(iso);
  if (lang === 'en') return `${weekdayLabel(date, lang).slice(0, 3)}, ${monthLabel(date, lang)} ${date.getDate()}`;
  return `${weekdayLabel(date, lang).slice(0, 3)} ${date.getDate()} ${monthLabel(date, lang)}`;
}

/** Calendar date without a weekday. es: "22 sep 2026". en: "Sep 22, 2026". */
export function formatCalendarDate(iso: string, lang: Lang = 'es'): string {
  const date = parseISODate(iso.slice(0, 10));
  if (lang === 'en') return `${monthLabel(date, lang)} ${date.getDate()}, ${date.getFullYear()}`;
  return `${date.getDate()} ${monthLabel(date, lang)} ${date.getFullYear()}`;
}

export function formatHeroEyebrow(iso: string, lang: Lang = 'es'): string {
  const date = parseISODate(iso);
  const weekday = weekdayLabel(date, lang);
  const month = monthLabel(date, lang);
  return t(lang, 'heroEyebrow', {
    weekday: lang === 'en' ? weekday : weekday.toUpperCase(),
    day: date.getDate(),
    month: lang === 'en' ? month : month.toUpperCase(),
  });
}

export function relativeDayLabel(iso: string, today: string, lang: Lang = 'es'): string {
  if (iso === today) return t(lang, 'today');
  const start = parseISODate(today);
  const target = parseISODate(iso);
  const diff = Math.round((target.getTime() - start.getTime()) / 86400000);
  if (diff === 1) return t(lang, 'tomorrow');
  if (diff > 1) return t(lang, 'inDays', { count: diff });
  return formatDayLong(iso, lang);
}
