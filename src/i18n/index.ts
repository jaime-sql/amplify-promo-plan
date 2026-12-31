import { en } from './en';
import { es, type MessageKey } from './es';

export type Lang = 'es' | 'en';
export type { MessageKey };

const dictionaries = { es, en };

export function t(lang: Lang, key: MessageKey, vars?: Record<string, string | number>): string {
  let text: string = dictionaries[lang][key];
  if (!vars) return text;
  for (const [name, value] of Object.entries(vars)) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

export { en, es };
