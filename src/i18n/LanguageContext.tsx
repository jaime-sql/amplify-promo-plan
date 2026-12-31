import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { t, type Lang } from './index';
import { langCookie, resolveLang } from './lang';
import { LanguageContext, type LanguageValue } from './language-context';

function browserLang(): Lang {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const language = typeof navigator === 'undefined' ? '' : navigator.language;
  const cookie = typeof document === 'undefined' ? '' : document.cookie;
  return resolveLang(cookie, timeZone, language);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (typeof window === 'undefined' ? 'es' : browserLang()));

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t(lang, 'title');
  }, [lang]);

  const value = useMemo<LanguageValue>(
    () => ({
      lang,
      setLang: (next) => {
        document.cookie = langCookie(next, window.location.protocol === 'https:');
        setLangState(next);
      },
      t: (key, vars) => t(lang, key, vars),
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
