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

/** Generic bank-wide product labels. Exact match only. */
export const BANK_WIDE_PRODUCTS = new Set([
  'Tarjetas de Crédito y Débito',
  'Tarjetas de Crédito y Débito CUSCATLAN',
  'Tarjetas de Crédito CUSCATLAN',
  'Tarjeta de Crédito o Débito de Banco Promerica',
  'Demás tarjetas de crédito y débito Mastercard Bancoagrícola',
]);

export function bankKey(bank: string): BankKey {
  const value = bank.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (value.includes('cuscatlan')) return 'cuscatlan';
  if (value.includes('promerica')) return 'promerica';
  if (value.includes('agricola')) return 'agricola';
  if (value.includes('davivienda')) return 'davivienda';
  if (value === 'bac' || value.startsWith('bac ') || value.includes('bac credomatic')) return 'bac';
  return value;
}

export function canonicalProduct(bank: string, product: string): string {
  const key = bankKey(bank);
  const hit = PRODUCT_ALIASES.find((item) => item.bankKey === key && item.alias === product);
  return hit ? hit.product : product;
}

export function isBankWideProduct(product: string): boolean {
  return BANK_WIDE_PRODUCTS.has(product);
}

export function promoAppliesToCard(
  rule: { bank: string; product: string },
  card: { bank: string; product: string },
): boolean {
  if (bankKey(rule.bank) !== bankKey(card.bank)) return false;
  if (isBankWideProduct(rule.product)) return true;
  return canonicalProduct(rule.bank, rule.product) === canonicalProduct(card.bank, card.product);
}
