import type { ProductRecord, PromoRule } from '../../data/schema/promo';
import {
  EXAMPLE_PRODUCTS,
  GENERIC_CREDIT_PRODUCTS,
  VERIFIED_PRODUCTS,
  bankKey,
  canonicalProduct,
  registerCatalogAliases,
} from './aliases';

export interface CatalogBank {
  bank: string;
  products: string[];
}

const BANK_ORDER = ['promerica', 'bac', 'cuscatlan', 'agricola'];

function orderProducts(bank: string, products: string[]): string[] {
  const key = bankKey(bank);
  const verified = VERIFIED_PRODUCTS.find((item) => item.bankKey === key)?.product;
  const generic = GENERIC_CREDIT_PRODUCTS.find((item) => item.bankKey === key)?.name;
  const ordered: string[] = [];
  if (verified && products.includes(verified)) ordered.push(verified);
  if (generic && products.includes(generic)) ordered.push(generic);
  for (const product of products) {
    if (!ordered.includes(product)) ordered.push(product);
  }
  return ordered;
}

function orderBanks(banks: CatalogBank[]): CatalogBank[] {
  return [...banks]
    .map((bank) => ({ ...bank, products: orderProducts(bank.bank, bank.products) }))
    .sort((left, right) => {
      const leftIndex = BANK_ORDER.indexOf(bankKey(left.bank));
      const rightIndex = BANK_ORDER.indexOf(bankKey(right.bank));
      const leftRank = leftIndex === -1 ? BANK_ORDER.length : leftIndex;
      const rightRank = rightIndex === -1 ? BANK_ORDER.length : rightIndex;
      return leftRank - rightRank;
    });
}

export function buildCatalog(promos: PromoRule[], products?: ProductRecord[] | null): CatalogBank[] {
  const source = products?.length ? products : EXAMPLE_PRODUCTS;
  registerCatalogAliases(source);
  const banks: CatalogBank[] = [];

  const ensure = (bank: string): CatalogBank => {
    const key = bankKey(bank);
    let entry = banks.find((item) => bankKey(item.bank) === key);
    if (!entry) {
      entry = { bank, products: [] };
      banks.push(entry);
    }
    return entry;
  };

  for (const product of source) {
    const datasetBank = promos.find((promo) => bankKey(promo.bank) === bankKey(product.bank))?.bank ?? product.bank;
    const entry = ensure(datasetBank);
    if (!entry.products.includes(product.name)) entry.products.push(product.name);
  }

  if (!products?.length) {
    for (const promo of promos) {
      const entry = ensure(promo.bank);
      const product = canonicalProduct(promo.bank, promo.product);
      if (!entry.products.includes(product) && !entry.products.includes(promo.product)) {
        entry.products.push(promo.product);
      }
    }
  }

  return orderBanks(banks);
}
