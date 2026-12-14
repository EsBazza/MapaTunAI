import { test as base, expect, type Page } from '@playwright/test';

/** A project with an exact GPS pin (Sta. Maria, Bulacan). */
export const EXACT_PROJECT = '24CD0103';
/** A project whose location is not confirmed (no exact pin). */
export const UNCONFIRMED_PROJECT = '18Z00004';

export const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'map', path: '/map' },
  { name: 'search', path: '/search?q=bridge' },
  { name: 'contractors', path: '/contractors' },
  { name: 'project-exact', path: `/projects/${EXACT_PROJECT}` },
  { name: 'project-unconfirmed', path: `/projects/${UNCONFIRMED_PROJECT}` },
  { name: 'project-missing', path: '/projects/DOESNOTEXIST1' },
] as const;

/**
 * The local dev server is wired to the production database. Every write, SMS
 * and AI call is blocked unless a test installs its own mock first (Playwright
 * runs the most recently added matching route first).
 */
async function blockWrites(page: Page) {
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    if (req.method() === 'GET' || req.method() === 'HEAD') return route.fallback();
    return route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Blocked in e2e: writes are disabled against production data.' }),
    });
  });
}

export const test = base.extend<{ consoleErrors: string[] }>({
  page: async ({ page }, provide) => {
    await blockWrites(page);
    await provide(page);
  },
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await provide(errors);
  },
});

export { expect };

/** Waits for fonts, then lets entrance motion settle. */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(900);
}
