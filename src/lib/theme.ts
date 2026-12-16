import { useSyncExternalStore } from 'react';
import { DARK_QUERY, THEME_KEY } from './theme-script';

/**
 * Light and dark themes. <html data-theme="light|dark"> drives every colour
 * (see globals.css). A saved choice lives in localStorage; with none, the
 * theme follows the device setting. The pre-paint script is in theme-script.ts.
 */
export type Theme = 'light' | 'dark';

function savedChoice(): Theme | null {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === 'dark' || c === 'light' ? c : null;
  } catch {
    return null;
  }
}

function deviceTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/** What the page should show now: the saved choice, else the device setting. */
export function wantedTheme(): Theme {
  return savedChoice() ?? deviceTheme();
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

/**
 * Save a choice. Picking what the device already uses clears the saved value,
 * so the page keeps following the device (e.g. its sunset switch) from then on.
 */
export function chooseTheme(theme: Theme) {
  try {
    if (theme === deviceTheme()) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode without storage: the choice lasts for this page only.
  }
  applyTheme(theme);
}

/** Re-render whenever data-theme on <html> changes. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function currentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** The theme on screen. 'light' while prerendering; corrected right after hydration. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => 'light');
}

/** Follow the device setting while no choice is saved. Returns a cleanup. */
export function followDeviceTheme(): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const onChange = () => {
    if (!savedChoice()) applyTheme(deviceTheme());
  };
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
