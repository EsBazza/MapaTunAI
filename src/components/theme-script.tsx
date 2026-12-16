'use client';

import { THEME_SCRIPT } from '@/lib/theme-script';

/**
 * The pre-paint theme script for <head>. A client component, so a render in the
 * browser (a 404 page, an error recovery) gets an inert text/plain copy: the
 * theme is already applied, and React warns about live <script> tags it renders.
 * See node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md.
 */
export function ThemeScript() {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  );
}
