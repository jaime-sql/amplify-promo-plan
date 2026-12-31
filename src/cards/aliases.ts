import type { CardKind, PromoEligibility, ProductRecord } from '../../data/schema/promo';
import { UNCLEAR_ELIGIBILITY } from '../data/normalize';

export type BankKey = 'promerica' | 'bac' | 'cuscatlan' | 'agricola' | 'davivienda' | string;

export interface ProductAlias {
  bankKey: BankKey;
  alias: string;
  product: string;
}

/** Exact dataset product names that map to a verified card front. Scoped by bank. */
export const PRODUCT_ALIASES: ProductAlias[] = [
  { bankKey: 'promerica', alias: 'Visa Libre Gold', product: 'Promerica Libre Gold' },
  { bankKey: 'promerica', alias: 'Promerica Libre Gold Visa', product: 'Promerica Libre Gold' },
  { bankKey: 'bac', alias: 'Visa Clásica', product: 'BAC Clásica' },
  { bankKey: 'bac', alias: 'Clásica Visa', product: 'BAC Clásica' },
  { bankKey: 'bac', alias: 'BAC Visa Clásica', product: 'BAC Clásica' },
  { bankKey: 'cuscatlan', alias: 'Cash Back', product: 'Cuscatlán Cash Back' },
  { bankKey: 'cuscatlan', alias: 'Cuscatlán Cash Back Mastercard', product: 'Cuscatlán Cash Back' },
];

export const VERIFIED_PRODUCTS = [
  { bankKey: 'promerica', bank: 'Promerica', product: 'Promerica Libre Gold', type: 'credit' },
  { bankKey: 'bac', bank: 'BAC', product: 'BAC Clásica', type: 'credit' },
  { bankKey: 'cuscatlan', bank: 'Cuscatlán', product: 'Cuscatlán Cash Back', type: 'credit' },
] as const;

/** Example picker products used when data/products.json is absent. Not a real catalog. */
export const GENERIC_CREDIT_PRODUCTS = [
  { bankKey: 'cuscatlan', bank: 'Cuscatlán', name: 'Otra tarjeta de crédito Cuscatlán', aliases: [], type: 'credit' },
  { bankKey: 'bac', bank: 'BAC', name: 'Otra tarjeta de crédito BAC', aliases: [], type: 'credit' },
  { bankKey: 'promerica', bank: 'Promerica', name: 'Otra tarjeta de crédito Promerica', aliases: [], type: 'credit' },
  { bankKey: 'agricola', bank: 'Banco Agrícola', name: 'Otra tarjeta de crédito Agrícola', aliases: [], type: 'credit' },
] as const;

export const EXAMPLE_PRODUCTS: ProductRecord[] = [
  ...VERIFIED_PRODUCTS.map((item) => ({
    bank: item.bank,
    name: item.product,
    aliases: PRODUCT_ALIASES.filter((alias) => alias.product === item.product).map((alias) => alias.alias),
    type: item.type,
  })),
  ...GENERIC_CREDIT_PRODUCTS.map((item) => ({
    bank: item.bank,
    name: item.name,
    aliases: [...item.aliases],
    type: item.type,
  })),
];

export function isGenericCreditProduct(product: string): boolean {
  return GENERIC_CREDIT_PRODUCTS.some((item) => item.name === product);
}

let catalogAliases: ProductAlias[] = [];
let catalogKinds: Array<{ bankKey: BankKey; product: string; type: CardKind }> = [];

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
  catalogKinds = products
    .filter((product) => product.type === 'credit' || product.type === 'debit')
    .map((product) => ({
      bankKey: bankKey(product.bank),
      product: product.name,
      type: product.type,
    }));
}

export function productKind(bank: string, product: string): CardKind | null {
  const key = bankKey(bank);
  const canonical = canonicalProduct(bank, product);
  const catalog = catalogKinds.find(
    (item) => item.bankKey === key && (item.product === canonical || item.product === product),
  );
  if (catalog) return catalog.type;
  const verified = VERIFIED_PRODUCTS.find(
    (item) => item.bankKey === key && (item.product === canonical || item.product === product),
  );
  if (verified) return verified.type;
  const generic = GENERIC_CREDIT_PRODUCTS.find((item) => item.bankKey === key && item.name === product);
  return generic?.type ?? null;
}

export function bankCreditCardsNote(bank: string): string {
  return `Aplica a tarjetas de crédito ${bank}`;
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
        bank_credit_cards: rule.eligibility.bank_credit_cards === true,
        products: Array.isArray(rule.eligibility.products) ? rule.eligibility.products : [],
        text: typeof rule.eligibility.text === 'string' ? rule.eligibility.text : '',
      }
    : UNCLEAR_ELIGIBILITY;
  if (eligibility.all_cards) return true;
  if (eligibility.bank_credit_cards && productKind(card.bank, card.product) === 'credit') return true;
  if (!eligibility.products.length) return false;
  return eligibility.products.some((name) => sameProduct(card.bank, name, card.product));
}

export function appliesViaBankCreditCards(
  rule: { bank: string; eligibility?: PromoEligibility | null },
  card: { bank: string; product: string },
): boolean {
  if (bankKey(rule.bank) !== bankKey(card.bank)) return false;
  return rule.eligibility?.bank_credit_cards === true && productKind(card.bank, card.product) === 'credit';
}
