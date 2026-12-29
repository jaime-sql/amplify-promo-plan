import { roundCents } from './calculator/money';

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

export function categoryPhrase(category: string): string {
  const phrases: Record<string, string> = {
    Súper: 'el súper',
    Farmacia: 'en la farmacia',
    Combustible: 'el combustible',
    Restaurantes: 'en el restaurante',
    Cafetería: 'en la cafetería',
  };
  return phrases[category] ?? `en ${category.toLowerCase()}`;
}

export function priorStepTimingWord(
  step: string | null,
  timing?: 'before' | 'after' | null,
): 'Antes' | 'Después' {
  if (timing === 'after' || timing === 'before') return timing === 'after' ? 'Después' : 'Antes';
  if (step === 'reportar') return 'Después';
  return 'Antes';
}

export function priorStepLabel(step: string | null): { kind: string; label: string } {
  if (step === 'reportar') return { kind: 'b-report', label: 'Reportar la compra' };
  if (step === 'inscribirse') return { kind: 'b-reg', label: 'Inscribirse' };
  if (step === 'activar') return { kind: 'b-act', label: 'Activar' };
  if (step === 'appointment') return { kind: 'b-reg', label: 'Pedir cita' };
  if (step === 'code') return { kind: 'b-act', label: 'Usar el código' };
  return { kind: 'b-none', label: 'Nada que hacer antes' };
}

export function limitCopy(purchase: {
  limitingCondition: string;
  cap: number | null;
  minimum: number | null;
  days: string[];
  percent: number;
}): { text: string; kind: 'ok' | 'warn' | 'bad' } {
  if (purchase.limitingCondition === 'minimum' && purchase.minimum != null) {
    return {
      text: `No aplica: la compra es menor al mínimo de ${plainMoney(purchase.minimum)}`,
      kind: 'bad',
    };
  }
  if (purchase.limitingCondition === 'cap' && purchase.cap != null) {
    return { text: `Te limita: el tope de ${plainMoney(purchase.cap)}`, kind: 'warn' };
  }
  if (purchase.limitingCondition === 'wrong_day') {
    return { text: 'No aplica: hoy no es un día válido', kind: 'bad' };
  }
  if (purchase.days.length === 1) {
    return { text: `Solo vale el ${purchase.days[0]}`, kind: 'warn' };
  }
  return { text: `Sin recorte: aplica el ${purchase.percent}% completo`, kind: 'ok' };
}
