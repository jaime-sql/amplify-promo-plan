import type { WeekdayName } from '../../data/schema/promo';

export const WEEKDAYS: WeekdayName[] = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

export const WEEKDAY_LABEL: Record<WeekdayName, string> = {
  domingo: 'Domingo',
  lunes: 'Lunes',
  martes: 'Martes',
  miércoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sábado: 'Sábado',
};

export const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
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

export function formatDayLong(iso: string): string {
  const date = parseISODate(iso);
  const weekday = WEEKDAY_LABEL[weekdayName(date)];
  return `${weekday} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function formatDayShort(iso: string): string {
  const date = parseISODate(iso);
  const weekday = WEEKDAY_LABEL[weekdayName(date)].slice(0, 3);
  return `${weekday} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function formatHeroEyebrow(iso: string): string {
  const date = parseISODate(iso);
  const weekday = WEEKDAY_LABEL[weekdayName(date)].toUpperCase();
  const month = MONTHS_SHORT[date.getMonth()].toUpperCase();
  return `Hoy · ${weekday} ${date.getDate()} ${month}`;
}

export function relativeDayLabel(iso: string, today: string): string {
  if (iso === today) return 'Hoy';
  const start = parseISODate(today);
  const target = parseISODate(iso);
  const diff = Math.round((target.getTime() - start.getTime()) / 86400000);
  if (diff === 1) return 'Mañana';
  if (diff > 1) return `En ${diff} días`;
  return formatDayLong(iso);
}
