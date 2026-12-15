'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { useLang, usePathname } from './client';
import { localize } from './config';

/**
 * next/link that keeps people in the language they are reading.
 *
 * No prefetch from the English home page: "/" is served from /en through the
 * proxy's rewrite, and from there Next guesses that "/data" is the [lang] page
 * with lang = "data", so every prefetch answers 404. Clicking still works; the
 * page then loads on click. Other pages guess right.
 */
export default function Link({ href, prefetch, ...props }: ComponentProps<typeof NextLink>) {
  const lang = useLang();
  const path = usePathname();
  const onEnglishHome = lang === 'en' && path === '/';
  return (
    <NextLink
      href={typeof href === 'string' ? localize(lang, href) : href}
      prefetch={prefetch ?? (onEnglishHome ? false : undefined)}
      {...props}
    />
  );
}
