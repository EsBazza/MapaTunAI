'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { useLang } from './client';
import { localize } from './config';

/** next/link that keeps people in the language they are reading. */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const lang = useLang();
  return <NextLink href={typeof href === 'string' ? localize(lang, href) : href} {...props} />;
}
