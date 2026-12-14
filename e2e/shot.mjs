// Quick capture for design review: node e2e/shot.mjs <path> <device> [out] [--full]
import { chromium, webkit, devices } from '@playwright/test';
const [, , path = '/', device = 'iPhone 14', out = `.impeccable/review/shot.png`, full] = process.argv;
const desk = device === 'desktop';
const browserType = desk || device.startsWith('Pixel') ? chromium : webkit;
const browser = await browserType.launch();
const ctx = await browser.newContext(desk ? { viewport: { width: 1440, height: 900 } } : devices[device]);
const page = await ctx.newPage();
await page.route('**/api/**', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.fallback() : r.fulfill({ status: 503, body: '{}' })));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`${process.env.BASE || "http://localhost:3100"}${path}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 25000 }).catch(() => {});
await page.waitForTimeout(Number(process.env.WAIT ?? 1200));
await page.screenshot({ path: out, fullPage: full === '--full' });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log(JSON.stringify({ out, overflow, errors: errors.slice(0, 8) }));
await browser.close();
