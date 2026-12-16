/**
 * Shared by the root layout (a server component) and src/lib/theme.ts (client):
 * this file must stay free of React hooks.
 *
 * THEME_SCRIPT runs in <head> before the first paint and sets <html data-theme>
 * from the saved choice, else the device setting, so pages never flash the
 * wrong theme. See node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md.
 */
export const THEME_KEY = 'theme';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

export const THEME_SCRIPT =
  `(function(){try{var c=localStorage.getItem("${THEME_KEY}");` +
  `var d=c==="dark"||(c!=="light"&&matchMedia("${DARK_QUERY}").matches);` +
  `document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;
