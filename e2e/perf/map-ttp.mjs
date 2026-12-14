// Time to first pins on the map, on a throttled phone.
// Usage: node e2e/perf/map-ttp.mjs [runs=3] [device="Pixel 7"]
// Needs the app on BASE (default http://localhost:3100), ideally a production build.
import { gzipSync } from 'node:zlib';
import { chromium, devices } from '@playwright/test';

const runs = Number(process.argv[2] ?? 3);
const trace = process.argv.includes('--trace');
const device = process.argv[3] ?? 'Pixel 7';
const base = process.env.BASE ?? 'http://localhost:3100';
// Lighthouse's mobile profile: 4x slower CPU, 1.6 Mbps down, 750 kbps up, 150 ms round trip.
const NETWORK = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };

const browser = await chromium.launch();
const results = [];
for (let n = 0; n < runs; n++) {
  const ctx = await browser.newContext({ ...devices[device] });
  // Read-only: block every write to the API.
  await ctx.route('**/api/**', (r) => (r.request().method() === 'GET' ? r.continue() : r.abort()));
  // The map worker's own downloads escape page-level throttling, so slow them here by
  // their gzipped size at the same bandwidth. One shared link: downloads queue behind each other.
  let linkFreeAt = 0;
  await ctx.route(/\/geo\/(points\.(json|bin|bin\.gz)|overview\.json|names\/\d+\.json)(\?|$)/, async (route) => {
    let res, body;
    try {
      res = await route.fetch();
      body = await res.body();
    } catch {
      return; // the run ended while this was in flight
    }
    // Already-gzipped files go over the wire as they are.
    const wire = route.request().url().endsWith('.gz') ? body.length : gzipSync(body).length;
    const start = Math.max(Date.now() + NETWORK.latency, linkFreeAt);
    linkFreeAt = start + (wire / NETWORK.downloadThroughput) * 1000;
    await new Promise((r) => setTimeout(r, linkFreeAt - Date.now()));
    await route.fulfill({ response: res, body }).catch(() => {});
  });
  await ctx.addInitScript(() => {
    new MutationObserver((_, obs) => {
      if (document.querySelector('.mtn-cluster')) {
        window.__firstPins = performance.now();
        obs.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  const page = await ctx.newPage();
  const t0 = Date.now();
  const big = [];
  if (trace) {
    page.on('requestfinished', async (req) => {
      const res = await req.response();
      const size = (await res?.body().catch(() => null))?.length ?? 0;
      const t = req.timing();
      if (size > 50_000) big.push({ url: req.url().replace(base, '').slice(0, 90), kb: Math.round(size / 1024), start: t.startTime - t0, end: Date.now() - t0 });
    });
  }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', NETWORK);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${base}/map`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__firstPins, null, { timeout: 120_000, polling: 100 });
  // Then every pin: the worker has the whole file and its index.
  await page
    .waitForFunction(() => performance.getEntriesByName('map:worker-ready').length > 0, null, { timeout: 120_000, polling: 250 })
    .catch(() => {});
  const r = await page.evaluate(() => {
    const mark = performance.getEntriesByName('map:worker-ready')[0];
    const canvas = document.querySelector('.mapboxgl-canvas');
    const style = performance.getEntriesByName('map:style-loaded')[0];
    return { firstPins: window.__firstPins, workerReady: mark?.startTime, styleLoaded: style?.startTime, timings: mark?.detail, canvas: !!canvas };
  });
  results.push(r);
  const t = r.timings ?? {};
  console.log(
    `run ${n + 1}: first pins ${(r.firstPins / 1000).toFixed(1)} s, all pins ${(r.workerReady / 1000).toFixed(1)} s` +
      `, style loaded ${((r.styleLoaded ?? NaN) / 1000).toFixed(1)} s` +
      ` (fetch ${Math.round(t.fetch)} · parse ${Math.round(t.parse)} · decode ${Math.round(t.decode)} · index ${Math.round(t.index)} ms)`,
  );
  if (trace) for (const b of big.sort((a, b) => a.start - b.start)) console.log(`   ${(b.start / 1000).toFixed(1)}–${(b.end / 1000).toFixed(1)} s  ${String(b.kb).padStart(6)} KB  ${b.url}`);
  await ctx.unrouteAll({ behavior: 'ignoreErrors' });
  await ctx.close();
}
await browser.close();
const med = (k) => results.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(results.length / 2)];
console.log(`median: first pins ${(med('firstPins') / 1000).toFixed(1)} s, all pins ${(med('workerReady') / 1000).toFixed(1)} s on ${device}`);
