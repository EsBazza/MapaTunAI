import { test, expect, settle, EXACT_PROJECT } from './fixtures';

/** English at the plain URL, Filipino under /fil, and a switch between them that keeps the page. */

test.describe('languages', () => {
  test('English pages say so and point to their Filipino version', async ({ page }) => {
    await page.goto('/map');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="alternate"][hreflang="fil"]')).toHaveAttribute('href', /\/fil\/map$/);
  });

  test('Filipino pages are in Filipino', async ({ page }) => {
    await page.goto('/fil');
    await settle(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
    await expect(page.getByRole('link', { name: 'Ipakita sa mapa' }).or(page.getByRole('link', { name: /Mapa/ })).first()).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', /\/$|^https?:\/\/[^/]+$/);
  });

  test('the switch opens the same page in the other language', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await settle(page);
    await page.locator('a[hreflang="fil"]:visible').first().click();
    await expect(page).toHaveURL(new RegExp(`/fil/projects/${EXACT_PROJECT}`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
    await expect(page.getByRole('button', { name: /^Mga dokumento/ })).toBeVisible();

    await page.locator('a[hreflang="en"]:visible').first().click();
    await expect(page).toHaveURL(new RegExp(`/projects/${EXACT_PROJECT}$`));
    await expect(page.getByRole('button', { name: /^Documents/ })).toBeVisible();
  });

  test('links inside a Filipino page stay in Filipino', async ({ page }) => {
    await page.goto('/fil/contractors');
    await settle(page);
    // The language switch (a[hreflang]) is the one link meant to leave Filipino.
    const hrefs = await page.locator('main a[href^="/"]:not([hreflang])').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    expect(hrefs.length).toBeGreaterThan(0);
    const english = hrefs.filter((h) => !h.startsWith('/fil') && !/^\/(api|geo)\//.test(h));
    expect(english).toEqual([]);
  });
});
