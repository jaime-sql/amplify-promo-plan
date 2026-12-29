import type { ProductRecord, PromoRule } from '../../data/schema/promo';
import { VERIFIED_PRODUCTS, bankKey, canonicalProduct, registerCatalogAliases } from './aliases';

export interface CatalogBank {
  bank: string;
  products: string[];
}

export function buildCatalog(promos: PromoRule[], products?: ProductRecord[] | null): CatalogBank[] {
  if (products?.length) {
    registerCatalogAliases(products);
    const banks: CatalogBank[] = [];
    for (const product of products) {
      const key = bankKey(product.bank);
      let entry = banks.find((item) => bankKey(item.bank) === key);
      if (!entry) {
        entry = { bank: product.bank, products: [] };
        banks.push(entry);
      }
      if (!entry.products.includes(product.name)) entry.products.push(product.name);
    }
    return banks;
  }

  registerCatalogAliases([]);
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

  for (const verified of VERIFIED_PRODUCTS) {
    const datasetBank = promos.find((promo) => bankKey(promo.bank) === verified.bankKey)?.bank ?? verified.bank;
    const entry = ensure(datasetBank);
    if (!entry.products.includes(verified.product)) entry.products.push(verified.product);
  }

  for (const promo of promos) {
    const entry = ensure(promo.bank);
    const product = canonicalProduct(promo.bank, promo.product);
    if (!entry.products.includes(product) && !entry.products.includes(promo.product)) {
      entry.products.push(promo.product);
    }
  }

  return banks;
}
