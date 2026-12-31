import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PromoDataset } from '../data/schema/promo';
import { categoryLabel, categoryPhrase, priorStepTimingWord } from './format';
import { en } from './i18n/en';
import { es } from './i18n/es';

describe('prior step timing', () => {
  it('reads Después for reportar when timing is missing', () => {
    expect(priorStepTimingWord('reportar')).toBe('Después');
  });

  it('reads Antes for the other steps when timing is missing', () => {
    expect(priorStepTimingWord('inscribirse')).toBe('Antes');
    expect(priorStepTimingWord('activar')).toBe('Antes');
    expect(priorStepTimingWord('appointment')).toBe('Antes');
    expect(priorStepTimingWord('code')).toBe('Antes');
  });

  it('uses an explicit before or after timing', () => {
    expect(priorStepTimingWord('reportar', 'before')).toBe('Antes');
    expect(priorStepTimingWord('activar', 'after')).toBe('Después');
  });
});

describe('category labels', () => {
  it('maps data slugs to Spanish and English labels', () => {
    expect(categoryLabel('ropa', 'es')).toBe('Ropa');
    expect(categoryLabel('ropa', 'en')).toBe('Clothing');
    expect(categoryLabel('telecomunicaciones', 'en')).toBe('Phone & internet');
    expect(categoryLabel('Súper', 'es')).toBe('Súper');
    expect(categoryLabel('Súper', 'en')).toBe('Supermarket');
  });

  it('falls back to Otros / Other for an unknown slug', () => {
    expect(categoryLabel('desconocido', 'es')).toBe('Otros');
    expect(categoryLabel('desconocido', 'en')).toBe('Other');
    expect(categoryLabel('desconocido', 'es')).not.toBe('desconocido');
  });

  it('uses a lowercase English hero phrase for a slug', () => {
    expect(categoryPhrase('ropa', 'en')).toBe('for clothing');
  });

  it('gives every real promo category an es and en label', () => {
    const path = resolve('data/promos.json');
    expect(existsSync(path)).toBe(true);
    const dataset = JSON.parse(readFileSync(path, 'utf8')) as PromoDataset;
    const categories = [...new Set(dataset.promos.map((row) => row.category))];
    expect(categories.length).toBeGreaterThan(0);
    for (const category of categories) {
      const esLabel = categoryLabel(category, 'es');
      const enLabel = categoryLabel(category, 'en');
      expect(esLabel, category).not.toBe(category);
      expect(enLabel, category).not.toBe(category);
      expect(esLabel.length).toBeGreaterThan(0);
      expect(enLabel.length).toBeGreaterThan(0);
      if (category === 'otros') {
        expect(esLabel).toBe(es.catOtros);
        expect(enLabel).toBe(en.catOtros);
      } else {
        expect(esLabel, category).not.toBe(es.catOtros);
        expect(enLabel, category).not.toBe(en.catOtros);
      }
    }
  });
});
