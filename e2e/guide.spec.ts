import AxeBuilder from '@axe-core/playwright';
import { test, expect, settle } from './fixtures';

/**
 * The step-by-step guides: the site tour (home page, then the map) and the
 * project page tour. Offered once, never forced, every step closable, and
 * replayable from the "How to use" buttons.
 */

const isPhone = (name: string) => ['iphone-se', 'iphone-14', 'pixel-7'].includes(name);
const PROJECT = '25CC0148'; // has news, so every project step is on the page

// Undo the fixture that marks the guides as seen, so the first visit is a first visit.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('guide-test-reset')) return;
    sessionStorage.setItem('guide-test-reset', '1');
    for (const id of ['home:v2', 'map:v1', 'project:v1']) localStorage.removeItem(`mapatunai:guide:${id}`);
  });
});

/** Steps through the open guide from its first step; returns the step count it showed. */
async function walk(page: import('@playwright/test').Page, firstTitle: RegExp, finish = 'Done') {
  const guide = page.getByRole('dialog');
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('heading')).toHaveText(firstTitle);
  const [first, total] = (await guide.getByText(/^Step \d+ of \d+$/).textContent())!.match(/\d+/g)!.map(Number);
  for (let i = first; i < total; i++) {
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide.getByText(`Step ${i + 1} of ${total}`)).toBeVisible();
  }
  await guide.getByRole('button', { name: finish }).click();
  return { first, total };
}

test('site tour: walks the home page, then carries on on the map', async ({ page }, testInfo) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Show me how', exact: true }).click();
  const home = await walk(page, /What this site is for/, 'Continue to the map');
  expect(home.first).toBe(1);
  expect(home.total).toBeGreaterThanOrEqual(6);

  // The map's steps start by themselves, numbered on from the home page's.
  await expect(page).toHaveURL(/\/map/);
  const guide = page.getByRole('dialog');
  await expect(guide.getByText(new RegExp(`^Step ${home.total + 1} of \\d+$`))).toBeVisible({ timeout: 30_000 });
  const map = await walk(page, /Projects near you/);
  // Phones keep the map style inside the area sheet, so that step is left out there.
  expect(map.total - home.total).toBe(isPhone(testInfo.project.name) ? 6 : 7);
  await expect(guide).toBeHidden();

  // The map no longer has a guide button, and doesn't offer its own tour after this one.
  await page.waitForTimeout(2000);
  await expect(page.getByRole('button', { name: /How to use/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
});

test('home: offered once, and replays from the button', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Show me how', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // Not offered again on the next visit, but the button still opens it.
  await page.reload();
  await settle(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
  await page.getByRole('button', { name: 'How to use this page' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('home: "Not now" dismisses the offer for good', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
  await page.reload();
  await settle(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
});

test('map, visited first: still offered once, and walks the controls on screen', async ({ page }, testInfo) => {
  await page.goto('/map');
  await page.getByRole('button', { name: 'Show me how' }).click({ timeout: 30_000 });
  const { total } = await walk(page, /Projects near you/);
  expect(total).toBe(isPhone(testInfo.project.name) ? 6 : 7);
});

test('project page: offered on the first visit, walks every part, replays from the button', async ({ page }) => {
  await page.goto(`/projects/${PROJECT}`);
  await settle(page);
  await page.getByRole('button', { name: 'Show me how', exact: true }).click({ timeout: 15_000 });
  const { total } = await walk(page, /One project, three ways to check it/);
  expect(total).toBeGreaterThanOrEqual(7);
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto(`/projects/${PROJECT}`);
  await settle(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
  await page.getByRole('button', { name: 'How to use', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the open guide has no serious accessibility problems', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Show me how', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('Filipino: the guide speaks Filipino', async ({ page }) => {
  await page.goto('/fil');
  await settle(page);
  await page.getByRole('button', { name: 'Ipakita', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('Para saan ang site na ito');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Susunod' })).toBeVisible();
});
