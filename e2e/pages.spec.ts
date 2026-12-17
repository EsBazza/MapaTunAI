import AxeBuilder from '@axe-core/playwright';
import { test, expect, settle, ROUTES } from './fixtures';

/**
 * Every page, on every device project: no sideways scrolling, no console errors,
 * no serious accessibility problems, touch-sized controls and zoom-proof inputs.
 */

/** Resource errors from the requests we block on purpose (AI, email codes, report writes). */
const isBlockedWrite = (msg: string) => /status of 503/.test(msg);

for (const route of ROUTES) {
  test.describe(route.name, () => {
    test('fits the screen and logs no errors', async ({ page, consoleErrors }) => {
      const res = await page.goto(route.path);
      expect(res?.status()).toBe(route.name === 'project-missing' ? 404 : 200);
      await settle(page);
      // The map streams tiles forever; give other pages a moment to finish their requests.
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);

      const errors = consoleErrors.filter((e) => !isBlockedWrite(e) && !(route.name === 'project-missing' && /404/.test(e)));
      expect(errors).toEqual([]);
    });

    test('has no serious accessibility problems', async ({ page }) => {
      // Checks the page as it finally looks: with motion on, blocks below the fold
      // are transparent until scrolled to (see "scroll reveal" in flows.spec.ts).
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route.path);
      await settle(page);
      const results = await new AxeBuilder({ page })
        // The map canvas and Mapbox's own controls are outside our markup.
        .exclude('.mapboxgl-canvas-container')
        .exclude('.mapboxgl-control-container')
        .exclude('nextjs-portal')
        .analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
      expect(serious).toEqual([]);
    });

    test('inputs are 16px or larger, so phones do not zoom in', async ({ page }) => {
      await page.goto(route.path);
      await settle(page);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=file]), select, textarea')]
          .filter((el) => el.offsetParent !== null)
          .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
          .map((el) => el.getAttribute('aria-label') || el.id || el.outerHTML.slice(0, 80)),
      );
      expect(small).toEqual([]);
    });

    test('controls are big enough to tap', async ({ page }, info) => {
      test.skip(!info.project.use.hasTouch, 'touch devices only');
      await page.goto(route.path);
      await settle(page);
      const tooSmall = await page.evaluate(() => {
        const MIN = 40; // Button size "sm"; everything else is 44px. Inline text links are exempt (WCAG 2.5.8).
        const els = [...document.querySelectorAll<HTMLElement>('button, a, [role=button], [role=tab], input, select, textarea, label:has(> input[type=radio])')];
        return els
          .filter((el) => {
            if (el.closest('.mapboxgl-control-container, nextjs-portal, [aria-hidden=true], .sr-only')) return false;
            if (el.matches('input[type=radio], input[type=checkbox], input[type=hidden]')) return false;
            const style = getComputedStyle(el);
            if (style.display === 'inline' || style.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) return false;
            return r.height < MIN;
          })
          .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
      });
      expect(tooSmall).toEqual([]);
    });
  });
}
