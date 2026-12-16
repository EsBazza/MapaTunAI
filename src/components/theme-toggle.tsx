'use client';

import { useEffect, useLayoutEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useDict } from '@/i18n/client';
import { applyTheme, chooseTheme, followDeviceTheme, useTheme, wantedTheme } from '@/lib/theme';

/**
 * Switches between light and dark. Both icons are in the HTML and CSS shows the
 * right one, so the button is correct before React loads.
 */
export function ThemeToggle({ variant = 'header', className = '' }: { variant?: 'header' | 'footer'; className?: string }) {
  const t = useDict().common.theme;
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? t.toDark : t.toLight;

  // In development React's remount clears the attribute the <head> script set; put it back
  // before paint. A no-op in production.
  useLayoutEffect(() => {
    applyTheme(wantedTheme());
  }, []);
  useEffect(() => followDeviceTheme(), []);

  const icons = (
    <>
      <Moon className="size-4 dark:hidden" strokeWidth={1.9} aria-hidden="true" />
      <Sun className="hidden size-4 dark:block" strokeWidth={1.9} aria-hidden="true" />
    </>
  );

  if (variant === 'footer') {
    return (
      <button
        type="button"
        onClick={() => chooseTheme(next)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-4 text-sm font-semibold text-ink hover:bg-sunken ${className}`}
      >
        <span className="text-accent">{icons}</span>
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => chooseTheme(next)}
      aria-label={label}
      title={label}
      className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-sunken hover:text-ink ${className}`}
    >
      {icons}
    </button>
  );
}
