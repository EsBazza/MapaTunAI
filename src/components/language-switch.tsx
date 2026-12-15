'use client';

import NextLink from 'next/link';
import { Languages } from 'lucide-react';
import { useDict, useLang, usePathname } from '@/i18n/client';
import { LANG_COOKIE, localize, type Lang } from '@/i18n/config';

/**
 * A link to the same page in the other language. Picking a language also
 * remembers it for the next visit to the home page (no other redirects).
 */
export function LanguageSwitch({
  variant = 'header',
  onNavy = false,
  className = '',
}: {
  variant?: 'header' | 'footer';
  /** The footer style on a navy band. */
  onNavy?: boolean;
  className?: string;
}) {
  const lang = useLang();
  const t = useDict().common.language;
  const path = usePathname();
  const other: Lang = lang === 'fil' ? 'en' : 'fil';

  const remember = (e: React.MouseEvent<HTMLAnchorElement>) => {
    document.cookie = `${LANG_COOKIE}=${other}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    // Keep the query and hash (a search, an open tab) in the other language too.
    const extra = window.location.search + window.location.hash;
    if (extra) e.currentTarget.href = localize(other, path) + extra;
  };

  if (variant === 'footer') {
    return (
      <NextLink
        href={localize(other, path)}
        // From a Filipino page Next guesses the English URL wrong (see src/i18n/link.tsx); switching is rare.
        prefetch={false}
        hrefLang={other}
        lang={other}
        onClick={remember}
        data-guide="lang"
        className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 text-sm font-semibold ${
          onNavy ? 'border-white/45 text-white hover:bg-white/10' : 'border-line-strong text-ink hover:bg-sunken'
        } ${className}`}
      >
        <Languages className={`size-4 ${onNavy ? 'text-amber' : 'text-accent'}`} aria-hidden="true" />
        {t.switchToFull}
      </NextLink>
    );
  }

  return (
    <NextLink
      href={localize(other, path)}
      // From a Filipino page Next guesses the English URL wrong (see src/i18n/link.tsx); switching is rare.
      prefetch={false}
      hrefLang={other}
      lang={other}
      onClick={remember}
      data-guide="lang"
      aria-label={t.switchToFull}
      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-ink-muted transition-colors duration-150 hover:bg-sunken hover:text-ink ${className}`}
    >
      <Languages className="size-4" strokeWidth={1.9} aria-hidden="true" />
      {t.switchTo}
    </NextLink>
  );
}
