/** Weekday names used in promo rules. Empty `days` means every day. */
export type WeekdayName =
  | 'lunes'
  | 'martes'
  | 'miércoles'
  | 'jueves'
  | 'viernes'
  | 'sábado'
  | 'domingo';

export type PriorStep = 'reportar' | 'inscribirse' | 'activar' | 'appointment' | 'code' | null;

export type CapPeriod = 'transaction' | 'day' | 'week' | 'month' | 'promo' | null;

/**
 * One verified (or clearly labeled example) card promo.
 * Field names match the dataset contract for the real JSON that will replace the example file.
 */
export interface PromoRule {
  bank: string;
  product: string;
  category: string;
  merchant: string;
  /** Discount percent, e.g. 20 for 20%. */
  percent: number;
  /** Maximum savings in USD. `null` means no cap. */
  cap: number | null;
  /** Cap window. `null` when `cap` is null. Missing period with a cap is treated as `transaction`. */
  cap_period?: CapPeriod;
  /** Minimum purchase in USD. `null` means no minimum. */
  minimum: number | null;
  days: WeekdayName[];
  /** Inclusive start date, YYYY-MM-DD. */
  valid_from: string;
  /** Inclusive end date, YYYY-MM-DD. */
  valid_to: string;
  prior_step: PriorStep;
  exclusions: string[];
  source_url: string;
  retrieved_at: string;
  /** Must be true on every record in the example file. Real records omit this or set false. */
  example?: boolean;
}

export interface PromoDataset {
  example: boolean;
  promos: PromoRule[];
}

export interface SelectedCard {
  bank: string;
  product: string;
}

export type TypicalAmounts = Record<string, number>;
