import { describe, expect, it } from 'vitest';
import { en } from './en';
import { es } from './es';
import { defaultLang, langCookie, readLangCookie, resolveLang } from './lang';

describe('language default', () => {
  it('uses Spanish for a Spanish-speaking time zone', () => {
    expect(defaultLang('America/El_Salvador', 'en-US')).toBe('es');
  });

  it('uses Spanish when navigator.language starts with es', () => {
    expect(defaultLang('America/New_York', 'es-SV')).toBe('es');
  });

  it('falls back to English', () => {
    expect(defaultLang('America/New_York', 'en-US')).toBe('en');
  });
});

describe('language cookie', () => {
  it('reads and writes the lang cookie', () => {
    expect(readLangCookie('lang=en')).toBe('en');
    expect(readLangCookie('other=1; lang=es')).toBe('es');
    expect(readLangCookie('lang=fr')).toBeNull();
    expect(langCookie('en', false)).toBe('lang=en; Max-Age=31536000; Path=/; SameSite=Lax');
    expect(langCookie('es', true)).toBe('lang=es; Max-Age=31536000; Path=/; SameSite=Lax; Secure');
  });

  it('lets a valid cookie win over the default', () => {
    expect(resolveLang('lang=en', 'America/El_Salvador', 'es-SV')).toBe('en');
    expect(resolveLang('lang=es', 'America/New_York', 'en-US')).toBe('es');
  });
});

describe('dictionaries', () => {
  it('keeps identical keys and no empty values', () => {
    const esKeys = Object.keys(es).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys).toEqual(esKeys);
    for (const key of esKeys) {
      expect(es[key as keyof typeof es].trim().length).toBeGreaterThan(0);
      expect(en[key as keyof typeof en].trim().length).toBeGreaterThan(0);
    }
  });
});
