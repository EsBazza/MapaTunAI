/**
 * Languages and URLs. English pages keep their prefix-less URLs (/map);
 * Filipino pages live under /fil (/fil/map). src/proxy.ts rewrites prefix-less
 * URLs to /en/... internally, so every page sits under app/[lang].
 * Browser-safe: no server-only imports.
 */
export const LANGS = ['en', 'fil'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';
/** Remembers the last language picked with the switch, for the next visit to "/". */
export const LANG_COOKIE = 'mtn_lang';

export const hasLang = (value: string | null | undefined): value is Lang => (LANGS as readonly string[]).includes(value ?? '');

/** BCP 47 tag for <html lang> and Intl formatting. */
export const htmlLang = (lang: Lang) => (lang === 'fil' ? 'fil' : 'en');
export const intlLocale = (lang: Lang) => (lang === 'fil' ? 'fil-PH' : 'en-PH');

const PREFIX_RE = /^\/(en|fil)(?=$|[/?#])/;
/** A file (/geo/points.bin.gz, /MAPATUNAI.png) or an API route: never localized. */
const UNLOCALIZED_RE = /^\/(api|_next)(\/|$)|^\/[^?#]*\.[a-z0-9]+([?#]|$)/i;

/** Splits "/fil/map?x" into { lang: "fil", path: "/map?x" }; "/map" has no language. */
export function stripLang(pathname: string): { lang: Lang | null; path: string } {
  const m = PREFIX_RE.exec(pathname);
  if (!m) return { lang: null, path: pathname || '/' };
  const rest = pathname.slice(m[0].length);
  return { lang: m[1] as Lang, path: rest === '' ? '/' : rest.startsWith('/') ? rest : `/${rest}` };
}

/** The URL people see for a site path in a language: "/map" → "/fil/map"; English unchanged. */
export function localize(lang: Lang, href: string): string {
  if (!href.startsWith('/') || href.startsWith('//') || UNLOCALIZED_RE.test(href)) return href;
  const { path } = stripLang(href);
  if (lang === 'en') return path;
  return path === '/' ? '/fil' : path.startsWith('/?') || path.startsWith('/#') ? `/fil${path.slice(1)}` : `/fil${path}`;
}

/** hreflang alternates for a site path (Metadata.alternates). */
export function alternatesFor(lang: Lang, path: string) {
  return {
    canonical: localize(lang, path),
    languages: { en: localize('en', path), fil: localize('fil', path), 'x-default': localize('en', path) },
  };
}
