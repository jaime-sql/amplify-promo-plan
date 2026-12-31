import { canonicalProduct } from './aliases';

/** No verified card fronts. Every card uses the plain template. */
export const VERIFIED_FACES: Record<string, string> = {};

export function verifiedFaceSrc(bank: string, product: string): string | null {
  return VERIFIED_FACES[`${bank}::${product}`] ?? null;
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
  return canonical;
}

export function cardDisplayName(product: string): string {
  return product;
}

export const PLAIN_FACE = {
  c1: 'hsl(232 30% 34%)',
  c2: 'hsl(232 40% 22%)',
  fg: 'hsl(42 60% 95%)',
};
