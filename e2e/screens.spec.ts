import { ROUTES, settle, test } from './fixtures';

/**
 * Full-page screenshots of every route on every device, for the before/after
 * review: `npm run test:e2e:shots` writes them to .impeccable/after (set SHOTS_DIR
 * to write somewhere else, e.g. .impeccable/baseline).
 */
const dir = process.env.SHOTS_DIR ?? '.impeccable/after';

for (const route of ROUTES) {
  test(`screenshot ${route.name}`, async ({ page }, info) => {
    await page.goto(route.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
    await settle(page);
    await page.screenshot({
      path: `${dir}/${info.project.name}/${route.name}.png`,
      fullPage: route.name !== 'map',
    });
  });
}
