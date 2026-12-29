import exampleDataset from '../../data/promos.example.json';
import type { PromoDataset, PromoRule } from '../../data/schema/promo';

const realModules = import.meta.glob('../../data/promos.json', { eager: true });

function isDataset(value: unknown): value is PromoDataset {
  if (!value || typeof value !== 'object') return false;
  const dataset = value as PromoDataset;
  return typeof dataset.example === 'boolean' && Array.isArray(dataset.promos);
}

function usesExampleData(dataset: PromoDataset): boolean {
  return dataset.example === true || dataset.promos.some((promo: PromoRule) => promo.example === true);
}

export interface LoadedDataset {
  dataset: PromoDataset;
  example: boolean;
  source: 'real' | 'example';
}

export function loadDataset(): LoadedDataset {
  const realEntry = Object.values(realModules)[0] as { default?: unknown } | undefined;
  const realValue = realEntry && 'default' in realEntry ? realEntry.default : realEntry;
  if (isDataset(realValue) && realValue.promos.length > 0 && !usesExampleData(realValue)) {
    return { dataset: realValue, example: false, source: 'real' };
  }
  const fallback = exampleDataset as PromoDataset;
  return { dataset: fallback, example: true, source: 'example' };
}
