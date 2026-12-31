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

export type PriorStepTiming = 'before' | 'after';

export type CapPeriod = 'transaction' | 'day' | 'week' | 'month' | 'promo' | 'card';

export type CardKind = 'credit' | 'debit';

export interface PromoCap {
  amount: number;
  period: CapPeriod;
}

export interface ExcludedDateRange {
  /** Inclusive start date, YYYY-MM-DD. */
  from: string;
  /** Inclusive end date, YYYY-MM-DD. */
  to: string;
}

export interface PromoEligibility {
  /** True only when the bank page says the promo covers every card. */
  all_cards: boolean;
  /** True when the promo covers every credit card from the same bank. Missing means false. */
  bank_credit_cards?: boolean;
  /** Exact product names, or bank-scoped aliases, that the promo covers. */
  products: string[];
  /** Bank wording kept for display. */
  text: string;
}

/**
 * One verified (or clearly labeled example) card promo.
 * Field names match the dataset contract for the real JSON that will replace the example file.
 * `caps`, `eligibility`, and `prior_step_timing` may be absent on older rows; the loader fills safe defaults.
 */
export interface PromoRule {
  /** Stable promo id. Optional until the next data export includes it on every row. */
  id?: string;
  bank: string;
  product: string;
  category: string;
  merchant: string;
  /** Discount percent, e.g. 20 for 20%. */
  percent: number;
  /** Every cap that applies. An empty list means no cap. */
  caps: PromoCap[];
  /** Who the promo covers. Unclear eligibility is `all_cards: false` with an empty `products` list. */
  eligibility: PromoEligibility;
  /** Minimum purchase in USD. `null` means no minimum. */
  minimum: number | null;
  days: WeekdayName[];
  /** Inclusive start date, YYYY-MM-DD. */
  valid_from: string;
  /** Inclusive end date, YYYY-MM-DD. */
  valid_to: string;
  prior_step: PriorStep;
  /** `before` or `after` paying. Missing timing uses the step default. */
  prior_step_timing?: PriorStepTiming | null;
  exclusions: string[];
  /** Inclusive blackout ranges. On these dates savings are $0. Missing means none. */
  excluded_dates?: ExcludedDateRange[];
  /** True when the bank text has blackout dates that were not fully parsed. Missing means false. */
  blackout_unparsed?: boolean;
  /** Bank wording for a limited item, kept verbatim. A scoped promo never counts toward the weekly total. */
  item_scope?: string;
  source_url: string;
  /** Optional bank page that links to the source. Must be an https URL when present. */
  linked_from_url?: string;
  retrieved_at: string;
  /** Must be true on every record in the example file. Real records omit this or set false. */
  example?: boolean;
  /** Legacy single cap. Used only when `caps` is absent. */
  cap?: number | null;
  cap_period?: CapPeriod | null;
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

export interface ProductRecord {
  bank: string;
  name: string;
  aliases: string[];
  /** Credit or debit. The three verified products are credit cards. */
  type: CardKind;
}

export interface ProductCatalogFile {
  products: ProductRecord[];
}
