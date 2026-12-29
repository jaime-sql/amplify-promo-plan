import type { PromoEligibility, ProductRecord } from '../../data/schema/promo';
import { UNCLEAR_ELIGIBILITY } from '../data/normalize';

export type BankKey = 'promerica' | 'bac' | 'cuscatlan' | 'agricola' | 'davivienda' | string;

export interface ProductAlias {
  bankKey: BankKey;
  alias: string;
  product: string;
}

/** Exact dataset product names that map to a verified card front. Scoped by bank. */
export const PRODUCT_ALIASES: ProductAlias[] = [
  { bankKey: 'promerica', alias: 'Visa Libre Gold', product: 'Promerica Libre Gold Visa' },
  { bankKey: 'bac', alias: 'Visa Clásica', product: 'BAC Visa Clásica' },
  { bankKey: 'cuscatlan', alias: 'Cash Back', product: 'Cuscatlán Cash Back Mastercard' },
];

export const VERIFIED_PRODUCTS = [
  { bankKey: 'promerica', bank: 'Promerica', product: 'Promerica Libre Gold Visa' },
  { bankKey: 'bac', bank: 'BAC', product: 'BAC Visa Clásica' },
  { bankKey: 'cuscatlan', bank: 'Cuscatlán', product: 'Cuscatlán Cash Back Mastercard' },
] as const;

let catalogAliases: ProductAlias[] = [];

export function bankKey(bank: string): BankKey {
  const value = bank.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (value.includes('cuscatlan')) return 'cuscatlan';
  if (value.includes('promerica')) return 'promerica';
  if (value.includes('agricola')) return 'agricola';
  if (value.includes('davivienda')) return 'davivienda';
  if (value === 'bac' || value.startsWith('bac ') || value.includes('bac credomatic')) return 'bac';
  return value;
}

export function registerCatalogAliases(products: ProductRecord[]): void {
  catalogAliases = products.flatMap((product) =>
    (product.aliases ?? []).map((alias) => ({
      bankKey: bankKey(product.bank),
      alias,
      product: product.name,
    })),
  );
}

function aliasTable(): ProductAlias[] {
  return catalogAliases.length ? [...PRODUCT_ALIASES, ...catalogAliases] : PRODUCT_ALIASES;
}

export function canonicalProduct(bank: string, product: string): string {
  const key = bankKey(bank);
  const hit = aliasTable().find((item) => item.bankKey === key && item.alias === product);
  return hit ? hit.product : product;
}

export function sameProduct(bank: string, left: string, right: string): boolean {
  return canonicalProduct(bank, left) === canonicalProduct(bank, right);
}

export function promoAppliesToCard(
  rule: { bank: string; product?: string; eligibility?: PromoEligibility | null },
  card: { bank: string; product: string },
): boolean {
  if (bankKey(rule.bank) !== bankKey(card.bank)) return false;
  const eligibility = rule.eligibility
    ? {
        all_cards: rule.eligibility.all_cards === true,
        products: Array.isArray(rule.eligibility.products) ? rule.eligibility.products : [],
        text: typeof rule.eligibility.text === 'string' ? rule.eligibility.text : '',
      }
    : UNCLEAR_ELIGIBILITY;
  if (eligibility.all_cards) return true;
  if (!eligibility.products.length) return false;
  return eligibility.products.some((name) => sameProduct(card.bank, name, card.product));
}
