import { roundCents } from './calculator/money';
import { t, type Lang } from './i18n';
import type { MessageKey } from './i18n/es';

export function plainMoney(n: number): string {
  const r = roundCents(n);
  return (
    '$' +
    r.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(r) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

export function moneyParts(n: number): { sign: string; whole: string; cents: string | null } {
  const r = roundCents(n);
  const whole = Math.floor(Math.abs(r) + 1e-9);
  const cents = Math.round((Math.abs(r) - whole) * 100);
  return {
    sign: r < 0 ? '-' : '',
    whole: whole.toLocaleString('en-US'),
    cents: cents ? String(cents).padStart(2, '0') : null,
  };
}

const PHRASE_KEYS: Record<string, MessageKey> = {
  Súper: 'phraseSuper',
  Farmacia: 'phrasePharmacy',
  Combustible: 'phraseFuel',
  Restaurantes: 'phraseRestaurants',
  Cafetería: 'phraseCafe',
};

const LABEL_KEYS: Record<string, MessageKey> = {
  restaurantes: 'catRestaurantes',
  ropa: 'catRopa',
  calzado: 'catCalzado',
  belleza: 'catBelleza',
  automotriz: 'catAutomotriz',
  gimnasio: 'catGimnasio',
  salud: 'catSalud',
  hogar: 'catHogar',
  entretenimiento: 'catEntretenimiento',
  telecomunicaciones: 'catTelecomunicaciones',
  librerias: 'catLibrerias',
  cafeteria: 'catCafeteria',
  hoteles: 'catHoteles',
  floristeria: 'catFloristeria',
  otros: 'catOtros',
  Súper: 'catSuper',
  Farmacia: 'catFarmacia',
  Combustible: 'catCombustible',
  Restaurantes: 'catRestaurantes',
  Cafetería: 'catCafeteria',
};

export function categoryLabel(category: string, lang: Lang = 'es'): string {
  const key = LABEL_KEYS[category];
  if (key) return t(lang, key);
  return t(lang, 'catOtros');
}

export function categoryPhrase(category: string, lang: Lang = 'es'): string {
  const key = PHRASE_KEYS[category];
  if (key) return t(lang, key);
  const label = categoryLabel(category, lang).toLowerCase();
  return t(lang, 'phraseOther', { category: label });
}

export function priorStepTimingWord(
  step: string | null,
  timing?: 'before' | 'after' | null,
  lang: Lang = 'es',
): string {
  if (timing === 'after' || timing === 'before') return timing === 'after' ? t(lang, 'after') : t(lang, 'before');
  if (step === 'reportar') return t(lang, 'after');
  return t(lang, 'before');
}

export function priorStepLabel(step: string | null, lang: Lang = 'es'): { kind: string; label: string } {
  if (step === 'reportar') return { kind: 'b-report', label: t(lang, 'stepReport') };
  if (step === 'inscribirse') return { kind: 'b-reg', label: t(lang, 'stepEnroll') };
  if (step === 'activar') return { kind: 'b-act', label: t(lang, 'stepActivate') };
  if (step === 'appointment') return { kind: 'b-reg', label: t(lang, 'stepAppointment') };
  if (step === 'code') return { kind: 'b-act', label: t(lang, 'stepCode') };
  return { kind: 'b-none', label: t(lang, 'stepNone') };
}

const DAY_KEYS: Record<string, MessageKey> = {
  domingo: 'weekdaySunday',
  lunes: 'weekdayMonday',
  martes: 'weekdayTuesday',
  miércoles: 'weekdayWednesday',
  jueves: 'weekdayThursday',
  viernes: 'weekdayFriday',
  sábado: 'weekdaySaturday',
};

export function limitCopy(
  purchase: {
    limitingCondition: string;
    cap: number | null;
    minimum: number | null;
    days: string[];
    percent: number;
  },
  lang: Lang = 'es',
): { text: string; kind: 'ok' | 'warn' | 'bad' } {
  if (purchase.limitingCondition === 'minimum' && purchase.minimum != null) {
    return {
      text: t(lang, 'limitMin', { amount: plainMoney(purchase.minimum) }),
      kind: 'bad',
    };
  }
  if (purchase.limitingCondition === 'cap' && purchase.cap != null) {
    return { text: t(lang, 'limitCap', { amount: plainMoney(purchase.cap) }), kind: 'warn' };
  }
  if (purchase.limitingCondition === 'wrong_day' || purchase.limitingCondition === 'excluded') {
    return { text: t(lang, 'limitDay'), kind: 'bad' };
  }
  if (purchase.days.length === 1) {
    const dayKey = DAY_KEYS[purchase.days[0]];
    const day = dayKey ? t(lang, dayKey).toLowerCase() : purchase.days[0];
    return { text: t(lang, 'onlyDay', { day }), kind: 'warn' };
  }
  return { text: t(lang, 'noCut', { percent: purchase.percent }), kind: 'ok' };
}
