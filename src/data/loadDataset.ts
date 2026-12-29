import type { ProductCatalogFile, ProductRecord, PromoDataset, PromoRule } from '../../data/schema/promo';
import { normalizeRule } from './normalize';

const realModules = import.meta.glob('../../data/promos.json', { eager: true });
const exampleModules = import.meta.glob('../../data/promos.example.json', { eager: true });
const productModules = import.meta.glob('../../data/products.json', { eager: true });

function isDataset(value: unknown): value is PromoDataset {
  if (!value || typeof value !== 'object') return false;
  const dataset = value as PromoDataset;
  return typeof dataset.example === 'boolean' && Array.isArray(dataset.promos);
}

function readModule(modules: Record<string, unknown>): unknown {
  const entry = Object.values(modules)[0] as { default?: unknown } | undefined;
  return entry && typeof entry === 'object' && 'default' in entry ? entry.default : entry;
}

function usesExampleData(dataset: PromoDataset): boolean {
  return dataset.example === true || dataset.promos.some((promo: PromoRule) => promo.example === true);
}

function normalizeDataset(dataset: PromoDataset): PromoDataset {
  return {
    ...dataset,
    promos: dataset.promos.map((promo) => normalizeRule(promo)),
  };
}

export interface LoadedDataset {
  dataset: PromoDataset;
  example: boolean;
  source: 'real' | 'example';
}

export function loadDataset(): LoadedDataset {
  const realValue = readModule(realModules);
  if (isDataset(realValue) && realValue.promos.length > 0 && !usesExampleData(realValue)) {
    return { dataset: normalizeDataset(realValue), example: false, source: 'real' };
  }
  const fallback = readModule(exampleModules);
  if (!isDataset(fallback)) {
    throw new Error('Example promo dataset is missing.');
  }
  return { dataset: normalizeDataset(fallback), example: true, source: 'example' };
}

export function loadProducts(): ProductRecord[] | null {
  const value = readModule(productModules);
  if (!value || typeof value !== 'object') return null;
  const file = value as ProductCatalogFile;
  if (!Array.isArray(file.products) || file.products.length === 0) return null;
  return file.products.filter(
    (product) => product && typeof product.bank === 'string' && typeof product.name === 'string',
  );
}
