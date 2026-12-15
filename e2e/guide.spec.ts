import AxeBuilder from '@axe-core/playwright';
import { test, expect, settle } from './fixtures';

/**
 * The step-by-step guides on the home page and the map: offered once, never
 * forced, every step closable, and replayable from the "How to use" button.
 */

const isPhone = (name: string) => ['iphone-se', 'iphone-14', 'pixel-7'].includes(name);

// Undo the fixture that marks the guides as seen, so the first visit is a first visit.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('guide-test-reset')) return;
    sessionStorage.setItem('guide-test-reset', '1');
    localStorage.removeItem('mapatunai:guide:home:v1');
    localStorage.removeItem('mapatunai:guide:map:v1');
  });
});

async function walk(page: import('@playwright/test').Page, firstTitle: RegExp) {
  const guide = page.getByRole('dialog');
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('heading')).toHaveText(firstTitle);
  const total = Number((await guide.getByText(/^Step 1 of \d+$/).textContent())!.match(/\d+$/)![0]);
  for (let i = 1; i < total; i++) {
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide.getByText(`Step ${i + 1} of ${total}`)).toBeVisible();
  }
  await guide.getByRole('button', { name: 'Done' }).click();
  await expect(guide).toBeHidden();
  return total;
}

test('home: offered once, walks through every step, and replays from the button', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Show me how', exact: true }).click();
  expect(await walk(page, /Find a project/)).toBeGreaterThanOrEqual(5);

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

test('map: walks through the controls that are on screen', async ({ page }, testInfo) => {
  await page.goto('/map');
  await page.getByRole('button', { name: 'Show me how' }).click({ timeout: 30_000 });
  const steps = await walk(page, /Projects near you/);
  // Phones keep the map style inside the area sheet, so that step is left out there.
  expect(steps).toBe(isPhone(testInfo.project.name) ? 5 : 6);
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
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('Maghanap ng proyekto');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Susunod' })).toBeVisible();
});
