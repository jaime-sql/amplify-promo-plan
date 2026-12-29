import { describe, expect, it } from 'vitest';
import { priorStepTimingWord } from './format';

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
