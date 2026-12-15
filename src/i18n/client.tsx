'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import { usePathname as useNextPathname, useRouter as useNextRouter } from 'next/navigation';
import { DEFAULT_LANG, localize, stripLang, type Lang } from './config';
import { DICTIONARIES, type Dictionary } from './dictionaries';

const LangContext = createContext<Lang>(DEFAULT_LANG);

/** Set once in app/[lang]/layout.tsx from the route's language. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = (): Lang => useContext(LangContext);

/** The page language's strings. */
export function useDict(): Dictionary {
  return DICTIONARIES[useLang()];
}

/** Turns a site path into this language's URL ("/map" → "/fil/map" on Filipino pages). */
export function useLocalize(): (href: string) => string {
  const lang = useLang();
  return useCallback((href: string) => localize(lang, href), [lang]);
}

/** The path without its language prefix, the same on the server and in the browser. */
export function usePathname(): string {
  return stripLang(useNextPathname() ?? '/').path;
}

/** next/navigation's router, with push/replace/prefetch kept in the page's language. */
export function useRouter() {
  const router = useNextRouter();
  const lang = useLang();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localize(lang, href), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localize(lang, href), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => router.prefetch(localize(lang, href), options),
    }),
    [router, lang]
  );
}
