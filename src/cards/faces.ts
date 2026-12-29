/** Exact product names that may show a verified card front from the v4 handoff. */
export const VERIFIED_FACES: Record<string, string> = {
  'Promerica Libre Gold Visa': '/card-faces/promerica-libre-gold-visa.svg',
  'BAC Visa Clásica': '/card-faces/bac-credomatic-visa-clasica.svg',
  'Cuscatlán Cash Back Mastercard': '/card-faces/cuscatlan-cashback-mastercard.svg',
};

export const BANK_COLORS: Record<string, string> = {
  Promerica: '#8E7952',
  BAC: '#01155E',
  Cuscatlán: '#003A5D',
  Agrícola: '#0B6B3A',
  Davivienda: '#C8102E',
};

export function verifiedFaceSrc(product: string): string | null {
  return VERIFIED_FACES[product] ?? null;
}

export function bankColor(bank: string): string {
  return BANK_COLORS[bank] ?? '#243056';
}

export function shortBank(bank: string): string {
  if (bank === 'BAC' || bank.startsWith('BAC ')) return 'BAC';
  if (bank.includes('Cuscatlán')) return 'Cuscatlán';
  if (bank.includes('Promerica')) return 'Promerica';
  return bank;
}

export function productChipLabel(bank: string, product: string): string {
  const prefix = `${bank} `;
  if (product.startsWith(prefix)) return product.slice(prefix.length);
  if (product.startsWith('Promerica ')) return product.slice('Promerica '.length);
  if (product.startsWith('BAC ')) return product.slice('BAC '.length);
  if (product.startsWith('Cuscatlán ')) return product.slice('Cuscatlán '.length);
  return product;
}

export function cardDisplayName(product: string): string {
  return product;
}
