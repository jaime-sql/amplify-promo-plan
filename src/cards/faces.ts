import { canonicalProduct, isGenericCreditProduct } from './aliases';

/** Exact product names that may show a verified card front from the v4 handoff. */
export const VERIFIED_FACES: Record<string, string> = {
  'Promerica Libre Gold Visa': '/card-faces/promerica-libre-gold-visa.svg',
  'BAC Visa Clásica': '/card-faces/bac-credomatic-visa-clasica.svg',
  'Cuscatlán Cash Back Mastercard': '/card-faces/cuscatlan-cashback-mastercard.svg',
};

export function verifiedFaceSrc(bank: string, product: string): string | null {
  if (isGenericCreditProduct(product)) return null;
  return VERIFIED_FACES[canonicalProduct(bank, product)] ?? VERIFIED_FACES[product] ?? null;
}

export function shortBank(bank: string): string {
  if (bank === 'BAC' || bank.startsWith('BAC ')) return 'BAC';
  if (bank.includes('Cuscatlán')) return 'Cuscatlán';
  if (bank.includes('Promerica')) return 'Promerica';
  if (bank.includes('Agrícola')) return 'Agrícola';
  return bank;
}

export function productChipLabel(bank: string, product: string): string {
  const canonical = canonicalProduct(bank, product);
  const prefixes = [`${bank} `, 'Promerica ', 'BAC ', 'Cuscatlán '];
  for (const prefix of prefixes) {
    if (canonical.startsWith(prefix)) return canonical.slice(prefix.length);
  }
  return product;
}

export function cardDisplayName(product: string): string {
  return product;
}

export const PLAIN_FACE = {
  c1: 'hsl(232 30% 34%)',
  c2: 'hsl(232 40% 22%)',
  fg: 'hsl(42 60% 95%)',
};
