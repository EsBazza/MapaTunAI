import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

/** A project with an exact GPS pin (Sta. Maria, Bulacan). */
export const EXACT_PROJECT = '24CD0103';
/** Its contractor: has partners, cancelled and not-started projects, and a bidder list. */
export const CONTRACTOR = 'pcab-15104';
/** A project whose location is not confirmed (no exact pin). */
export const UNCONFIRMED_PROJECT = '18Z00004';

export const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'map', path: '/map' },
  { name: 'search', path: '/search?q=bridge' },
  { name: 'contractors', path: '/contractors' },
  { name: 'contractor', path: `/contractors/${CONTRACTOR}` },
  { name: 'areas', path: '/areas' },
  { name: 'area-region', path: '/areas/central-luzon' },
  { name: 'area-province', path: '/areas/central-luzon/bulacan' },
  { name: 'area-city', path: '/areas/central-luzon/bulacan/city-of-malolos' },
  { name: 'data', path: '/data' },
  { name: 'project-exact', path: `/projects/${EXACT_PROJECT}` },
  { name: 'project-unconfirmed', path: `/projects/${UNCONFIRMED_PROJECT}` },
  { name: 'project-missing', path: '/projects/DOESNOTEXIST1' },
  // Filipino pages: same checks, longer words (overflow, tap sizes).
  { name: 'fil-home', path: '/fil' },
  { name: 'fil-map', path: '/fil/map' },
  { name: 'fil-search', path: '/fil/search?q=tulay' },
  { name: 'fil-contractor', path: `/fil/contractors/${CONTRACTOR}` },
  { name: 'fil-area-province', path: '/fil/areas/central-luzon/bulacan' },
  { name: 'fil-data', path: '/fil/data' },
  { name: 'fil-project-exact', path: `/fil/projects/${EXACT_PROJECT}` },
  { name: 'fil-project-unconfirmed', path: `/fil/projects/${UNCONFIRMED_PROJECT}` },
] as const;

/**
 * The local dev server may be wired to the production database. Every write,
 * email and AI call is blocked unless a test installs its own mock first
 * (Playwright runs the most recently added matching route first, and page
 * routes before context routes). Set on the context so popups and extra pages
 * are covered too.
 */
async function blockWrites(context: BrowserContext) {
  await context.route('**/api/**', async (route) => {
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
  context: async ({ context }, provide) => {
    await blockWrites(context);
    // The page guides' invitation would sit over the page in every test: mark them seen.
    // guide.spec.ts clears this for its own tests.
    await context.addInitScript(() => {
      try {
        if (sessionStorage.getItem('guide-test-reset')) return; // a guide test runs it for real
        // Keys: GUIDE_IDS in src/components/guide/guide.tsx.
        for (const id of ['home:v2', 'map:v1', 'project:v1']) localStorage.setItem(`mapatunai:guide:${id}`, '1');
      } catch {}
    });
    await provide(context);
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
