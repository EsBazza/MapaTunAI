import AxeBuilder from '@axe-core/playwright';
import { test, expect, settle, ROUTES } from './fixtures';

/**
 * Dark mode: every page follows a dark device setting before the first paint,
 * keeps its contrast (axe checks colours too), and the header button switches
 * and remembers the theme. Desktop only: the colours are the same on every device.
 */

test.describe('dark mode', () => {
  // Reduced motion: check the page as it finally looks, not mid-reveal (see pages.spec.ts).
  test.use({ colorScheme: 'dark', reducedMotion: 'reduce' });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'colours are the same on every device');
  });

  for (const route of ROUTES) {
    test(`${route.name}: dark from the first paint, with no serious accessibility problems`, async ({ page }) => {
      await page.goto(route.path);
      // Set by the inline script in <head>, before React loads.
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await settle(page);
      const results = await new AxeBuilder({ page })
        .exclude('.mapboxgl-canvas-container')
        .exclude('.mapboxgl-control-container')
        .exclude('nextjs-portal')
        .analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
      expect(serious).toEqual([]);
    });
  }

  test('the header button switches the theme and remembers it', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('banner').getByRole('button', { name: 'Light mode' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    // Back to the device setting: nothing is saved, so the page follows the device again.
    await page.getByRole('banner').getByRole('button', { name: 'Dark mode' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
  });
});
