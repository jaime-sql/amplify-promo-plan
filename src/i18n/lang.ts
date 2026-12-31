import type { Lang } from './index';

export const LANG_COOKIE = 'lang';
export const LANG_MAX_AGE = 60 * 60 * 24 * 365;

/** IANA zones for Spanish-speaking Latin America and Spain. */
export const SPANISH_TIME_ZONES = [
  'America/Mexico_City',
  'America/Cancun',
  'America/Merida',
  'America/Monterrey',
  'America/Matamoros',
  'America/Mazatlan',
  'America/Chihuahua',
  'America/Ojinaga',
  'America/Hermosillo',
  'America/Tijuana',
  'America/Bahia_Banderas',
  'America/Ciudad_Juarez',
  'America/Guatemala',
  'America/El_Salvador',
  'America/Tegucigalpa',
  'America/Managua',
  'America/Costa_Rica',
  'America/Panama',
  'America/Havana',
  'America/Santo_Domingo',
  'America/Puerto_Rico',
  'America/Bogota',
  'America/Caracas',
  'America/Guayaquil',
  'Pacific/Galapagos',
  'America/Lima',
  'America/La_Paz',
  'America/Santiago',
  'America/Punta_Arenas',
  'Pacific/Easter',
  'America/Argentina/Buenos_Aires',
  'America/Argentina/Cordoba',
  'America/Argentina/Salta',
  'America/Argentina/Jujuy',
  'America/Argentina/Tucuman',
  'America/Argentina/Catamarca',
  'America/Argentina/La_Rioja',
  'America/Argentina/San_Juan',
  'America/Argentina/Mendoza',
  'America/Argentina/San_Luis',
  'America/Argentina/Rio_Gallegos',
  'America/Argentina/Ushuaia',
  'America/Asuncion',
  'America/Montevideo',
  'Europe/Madrid',
  'Atlantic/Canary',
  'Africa/Ceuta',
] as const;

export function isLang(value: string | null | undefined): value is Lang {
  return value === 'es' || value === 'en';
}

export function defaultLang(timeZone: string, navigatorLanguage: string): Lang {
  if ((SPANISH_TIME_ZONES as readonly string[]).includes(timeZone)) return 'es';
  if (navigatorLanguage.toLowerCase().startsWith('es')) return 'es';
  return 'en';
}

export function readLangCookie(cookieHeader: string): Lang | null {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === LANG_COOKIE) {
      const value = rest.join('=');
      return isLang(value) ? value : null;
    }
  }
  return null;
}

export function langCookie(lang: Lang, secure: boolean): string {
  const securePart = secure ? '; Secure' : '';
  return `${LANG_COOKIE}=${lang}; Max-Age=${LANG_MAX_AGE}; Path=/; SameSite=Lax${securePart}`;
}

export function resolveLang(cookieHeader: string, timeZone: string, navigatorLanguage: string): Lang {
  return readLangCookie(cookieHeader) ?? defaultLang(timeZone, navigatorLanguage);
}
