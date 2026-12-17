import { test, expect, settle, EXACT_PROJECT, CONTRACTOR, UNCONFIRMED_PROJECT } from './fixtures';

/**
 * The main things people do, on phones and desktop. Every write is blocked or
 * mocked (see fixtures.ts): no email is sent and nothing is saved.
 */

const MALOLOS = '/map?region=Region%20III%20(Central%20Luzon)&province=Bulacan&city=City%20of%20Malolos';
const isPhone = (name: string) => ['iphone-se', 'iphone-14', 'pixel-7'].includes(name);

test.describe('map', () => {
  test('draws the overview before every pin has loaded, and its clusters zoom in', async ({ page }) => {
    // Hold back the full pin file: only overview.json is there to draw from.
    await page.route('**/geo/points.bin.gz', () => {});
    await page.goto('/map');
    const cluster = page.locator('.mtn-cluster').first();
    await expect(cluster).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Loading projects' })).toBeVisible();

    // The cluster nearest the middle of the screen (others can sit under the search bar).
    const middle = await page.evaluate(() => {
      const cx = innerWidth / 2;
      const cy = innerHeight / 2;
      const rects = [...document.querySelectorAll('.mtn-cluster')].map((el) => el.getBoundingClientRect());
      const d = rects.map((r) => Math.hypot(r.x + r.width / 2 - cx, r.y + r.height / 2 - cy));
      return d.indexOf(Math.min(...d));
    });
    const count = await page.locator('.mtn-cluster').count();
    await page.locator('.mtn-cluster').nth(middle).click();
    // Tapping zooms in (two levels without the full index): the clusters split up.
    await expect.poll(async () => page.locator('.mtn-cluster').count(), { timeout: 10_000 }).not.toBe(count);
  });

  test('phone: area sheet, legend sheet and the results sheet', async ({ page }, info) => {
    test.skip(!isPhone(info.project.name), 'phone layout');
    await page.goto(MALOLOS);
    const results = page.getByRole('region', { name: 'City of Malolos' }).or(page.locator('[aria-label="City of Malolos"]'));
    // The list waits for every pin. Alone that is ~3 s here, but three map pages at
    // once (one per test worker) starve the CPU: like the test below, allow 45 s.
    await expect(results.first()).toBeVisible({ timeout: 45_000 });

    await page.getByRole('button', { name: /Area and map style/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Area and map style' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('combobox', { name: 'Province' })).toHaveValue('Bulacan');
    await sheet.getByRole('button', { name: 'Show on map' }).click();
    await expect(sheet).toBeHidden();

    await page.getByRole('button', { name: 'Legend' }).click();
    await expect(page.getByRole('dialog', { name: 'How to read the map' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'How to read the map' })).toBeHidden();
  });

  test('phone: Mapbox logo and credits stay visible above the results sheet', async ({ page }, info) => {
    test.skip(!isPhone(info.project.name), 'phone layout');
    await page.goto(MALOLOS);
    const sheet = page.locator('section[aria-label="City of Malolos"]');
    await expect(sheet).toBeVisible({ timeout: 45_000 });

    // Visible = inside the viewport and the topmost element at its centre (not under the sheet).
    const uncovered = (selector: string) =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return `${sel} missing`;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.top < 0 || r.bottom > window.innerHeight) return `${sel} off screen`;
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit && (el === hit || el.contains(hit)) ? 'ok' : `${sel} covered`;
      }, selector);

    // The sheet opens half way; its handle steps half → full → peek.
    const handle = sheet.getByRole('button', { name: /Expand list|Shrink list/ });
    const check = async (position: string) => {
      await page.waitForTimeout(700); // let the sheet spring settle
      expect(await uncovered('.mapboxgl-ctrl-logo'), `logo, ${position}`).toBe('ok');
      expect(await uncovered('.mapboxgl-ctrl-attrib'), `credits, ${position}`).toBe('ok');
    };
    await check('half');
    await handle.click();
    await handle.click();
    await check('peek');
  });

  test('desktop: side panel lists the area with names', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop layout');
    await page.goto(MALOLOS);
    const panel = page.getByRole('complementary', { name: 'City of Malolos' });
    await expect(panel).toBeVisible({ timeout: 20_000 });
    await expect(panel.getByRole('button').nth(1)).toContainText(/\w{4,}/);
  });

  test('loads project names only for the area on screen', async ({ page, context }) => {
    test.setTimeout(90_000);
    const slices: string[] = [];
    // The worker's fetches are reported on the context, not always on the page.
    context.on('request', (r) => {
      const p = new URL(r.url()).pathname;
      if (p.startsWith('/geo/names')) slices.push(p);
    });
    await page.goto(MALOLOS);
    // The pins file is large in dev; wait for the area list, then for its names.
    await expect(page.locator('[aria-label="City of Malolos"]').first()).toBeVisible({ timeout: 45_000 });
    await expect.poll(() => slices.length, { timeout: 30_000 }).toBeGreaterThan(0);
    expect(slices).not.toContain('/geo/names.json');
    expect(slices.length).toBeLessThan(8);
  });

  test('a "near me" link to the map asks for the location', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.8428, longitude: 120.9864 });
    await page.goto('/map?near=1');
    await expect(page.getByText(/project/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Near me', pressed: true })).toBeVisible({ timeout: 20_000 });
  });
});

test.describe('news', () => {
  // A project an article names by its contract ID (src/data/news.ts); it is in the dev database too.
  const NEWS_PROJECT = '25CC0148';

  test('a project named in an article shows it, labelled, with the caveat, linking out', async ({ page }) => {
    await page.goto(`/projects/${NEWS_PROJECT}`);
    const news = page.getByRole('region', { name: 'In the news' });
    await expect(news).toBeVisible();
    await expect(news.getByText('About this project')).toBeVisible();
    await expect(news.getByText(/MapaTunAI hasn’t checked them/)).toBeVisible();
    const link = news.getByRole('link', { name: /Topnotch/ });
    await expect(link).toHaveAttribute('href', /^https:\/\/www\.philstar\.com\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  });

  test('home: featured reports list the projects they name, and a project opens its page', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: /In the news/ });
    const cards = section.getByRole('article');
    await expect(cards).toHaveCount(3);
    // The rest wait behind a native disclosure.
    await section.getByText(/^Show \d+ more reports?$/).click();
    expect(await cards.count()).toBeGreaterThan(3);
    // Each card lists its projects. 25CC0155 (named by the Aug 2026 Manila Bulletin report) is in the dev database too.
    const project = section.getByRole('link', { name: /25CC0155/ });
    await expect(project).toBeVisible();
    await project.click();
    await expect(page).toHaveURL(/\/projects\/25CC0155$/);
  });
});

test.describe('home page', () => {
  test('scroll reveal: blocks below the fold fade in and end fully visible', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    const why = page.locator('#why-title').locator('xpath=ancestor::*[contains(@class,"reveal")][1]');
    await why.scrollIntoViewIfNeeded();
    // Either it was on screen at load (never hidden) or it has been revealed.
    await expect(why).not.toHaveAttribute('data-reveal', 'hidden');
    await expect.poll(() => why.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  });

  test('with reduced motion nothing is hidden', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await settle(page);
    expect(await page.locator('[data-reveal="hidden"]').count()).toBe(0);
  });

  test('the region ranking lives on Areas; the footer language switch only on phones', async ({ page }, info) => {
    await page.goto('/areas');
    await settle(page);
    await expect(page.getByRole('heading', { name: 'Warning signs by region' })).toBeVisible();
    const footerSwitch = page.locator('footer a[hreflang]');
    if (info.project.name === 'desktop') await expect(footerSwitch).toBeHidden();
    else if (/pixel|iphone/.test(info.project.name)) await expect(footerSwitch).toBeVisible();
  });
});

test.describe('project page', () => {
  test('the record is in the server HTML, before any JavaScript', async ({ request }) => {
    const res = await request.get(`/projects/${EXACT_PROJECT}`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<h1[^>]*>[^<]*Bank Improvement/);
    expect(html).toContain('Contract amount');
  });

  test('one page, no tabs: the sections read in order', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await expect(page.getByRole('tab')).toHaveCount(0);
    const titles = await page.locator('main h2, h2').evaluateAll((hs) => hs.map((h) => h.textContent?.trim() ?? ''));
    const order = ['At a glance', 'From above', 'Reports from people nearby'].map((t) => titles.findIndex((x) => x.includes(t)));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    // The rest of the record is folded away at the end.
    await expect(page.getByText('More details')).toBeVisible();
  });

  test('the Documents button lists every file with what it is', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await page.getByRole('button', { name: /^Documents/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Documents' });
    await expect(dialog).toBeVisible();
    // Each file opens in a new tab; the DPWH record is always offered.
    const files = dialog.locator('a[target="_blank"]');
    expect(await files.count()).toBeGreaterThanOrEqual(1);
    await expect(dialog.getByRole('link', { name: /DPWH record/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('the before/after slider leaves vertical scrolling to the page', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    const slider = page.locator('.cursor-ew-resize').first();
    await expect(slider).toBeVisible({ timeout: 15_000 });
    expect(await slider.evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y');
  });

  test('a #community link lands on the reports', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}#community`);
    await expect(page.getByRole('heading', { name: 'Reports from people nearby' })).toBeInViewport({ timeout: 15_000 });
  });

  test('tapping a question answers from the record, and a typed one gets an answer with follow-ups', async ({ page }) => {
    // The AI is mocked: nothing is sent to the model.
    await page.route('**/api/ai/ask', async (r) => {
      const body = r.request().postDataJSON() as { preset?: string; question?: string };
      return r.fulfill({
        json: body.preset
          ? { answer: 'The record marks it as completed.', followUps: [], source: 'record' }
          : { answer: 'The contractor is Newbig Four J Construction.', followUps: ['How much is the contract?'], source: 'ai' },
      });
    });
    await page.goto(`/projects/${EXACT_PROJECT}`);
    // The chat sits beside the page: a button in the corner opens it.
    await page.getByRole('button', { name: 'Ask about this project' }).click();
    const chat = page.getByRole('dialog', { name: 'Ask about this project' });
    await expect(chat).toBeVisible();
    await chat.getByRole('button', { name: 'Is it on time?' }).click();
    await expect(chat.getByText('The record marks it as completed.')).toBeVisible();
    await chat.getByLabel('Your question about this project').fill('Who built this?');
    await chat.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(chat.getByText('The contractor is Newbig Four J Construction.')).toBeVisible();
    await expect(chat.getByRole('button', { name: 'How much is the contract?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(chat).toBeHidden();
  });

  test('every year shows one photo per year with a new picture', async ({ page }) => {
    // Looks up the photo of each year on the satellite archive: slow when many tests run at once.
    test.slow();
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await page.getByRole('radio', { name: 'Every year' }).check({ force: true });
    const section = page.locator('#from-above');
    const years = section.getByRole('button', { name: /^20\d\d$/ });
    await expect(years.first()).toBeVisible({ timeout: 60_000 });
    const year = (await years.first().innerText()).trim();
    await years.first().click();
    const photo = section.locator(`img[alt^="Satellite photo of the project site, ${year}."]`);
    await expect(photo).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 60_000 }).toBe(true);
  });
});

test.describe('report flow (mocked)', () => {
  // A 1×1 JPEG.
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

  test('what you saw and photos first, then the email and its code, then it sends', async ({ page, context }, info) => {
    test.skip(!isPhone(info.project.name), 'phones');
    // BotID guards these requests; outside Vercel its challenge fails before our mock sees them.
    test.skip(!!process.env.E2E_PROD, 'run against the dev server');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.8428, longitude: 120.9864 });
    // Mock the code email, the uploads and the save: nothing leaves this machine, nothing is stored.
    let verified = false;
    await page.route('**/api/verify/status', (r) =>
      r.fulfill({ json: verified ? { verified: true, reporterId: 'cmreporter0001e2e', expiresAt: '2027-01-01T00:00:00Z' } : { verified: false } }),
    );
    await page.route('**/api/verify/start', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ maskedEmail: 'j•••@gmail.com', ttlMinutes: 5 }) }),
    );
    await page.route('**/api/verify/confirm', (r) => {
      verified = true;
      return r.fulfill({ json: { reporterId: 'cmreporter0001e2e' } });
    });
    let uploads = 0;
    await page.route('**/api/reports/upload', (r) => {
      if (r.request().method() === 'GET') return r.fulfill({ json: { mode: 'client-token' } });
      uploads++;
      return r.fulfill({ json: { type: 'blob.generate-client-token', clientToken: 'vercel_blob_client_e2estore_token' } });
    });
    await page.route('https://vercel.com/api/blob/**', (r) => {
      const pathname = new URL(r.request().url()).searchParams.get('pathname') ?? '';
      return r.fulfill({
        json: { url: `https://e2estore.private.blob.vercel-storage.com/${pathname}`, downloadUrl: '', pathname, contentType: 'image/jpeg', contentDisposition: 'inline' },
      });
    });
    let sent: Record<string, unknown> | null = null;
    await page.route('**/api/reports', (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      sent = r.request().postDataJSON();
      return r.fulfill({ status: 201, json: { id: 'e2e-report' } });
    });

    await page.goto(`/projects/${EXACT_PROJECT}#community`);
    await page.getByRole('button', { name: /Send (a|the first) report/ }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // The dialog fills the phone screen and its action bar is on screen.
    const box = await dialog.boundingBox();
    const vp = page.viewportSize()!;
    expect(box!.height).toBeGreaterThan(vp.height - 2);

    await dialog.getByRole('button', { name: /location/i }).first().click();
    await expect(dialog.getByRole('status')).toContainText(/can report/i);
    await expect(dialog).toContainText('Step 1 of 4');
    const next = dialog.getByRole('button', { name: 'Next', exact: true });
    await next.click();

    // What you saw: one choice is enough, the comment is optional.
    await expect(next).toBeDisabled();
    await dialog.getByRole('button', { name: 'No work happening' }).click();
    await expect(next).toBeEnabled();
    await next.click();

    // Photos stay on the phone until the email is verified.
    await expect(next).toBeDisabled();
    await dialog.locator('input[type=file]:not([capture])').setInputFiles({ name: 'site.jpg', mimeType: 'image/jpeg', buffer: jpeg });
    await expect(next).toBeEnabled();
    expect(uploads).toBe(0);
    await next.click();

    await expect(dialog.getByRole('heading', { name: 'Last step: verify your email' })).toBeVisible();
    const email = dialog.getByLabel(/email address/i);
    await expect(email).toHaveAttribute('type', 'email');
    await expect(email).toHaveAttribute('autocomplete', 'email');
    await email.fill('juan.dela.cruz@gmail.com');
    await dialog.getByRole('button', { name: /email me a code/i }).click();

    const code = dialog.locator('#rf-code');
    await expect(code).toBeVisible();
    await expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    await expect(code).toHaveAttribute('inputmode', 'numeric');
    await code.fill('123456');
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Verified: the photo uploads and the report sends by itself.
    await expect(dialog.getByRole('heading', { name: /Your report is posted/ })).toBeVisible({ timeout: 15_000 });
    expect(sent).toMatchObject({ kind: 'PROBLEM', issueTypes: ['NO_WORK'], comment: '' });
    expect(String((sent as { photos?: string[] } | null)?.photos?.[0])).toMatch(/cmreporter0001e2e/);
  });

  test('a closed report keeps its choices for next time', async ({ page, context }, info) => {
    test.skip(!isPhone(info.project.name), 'phones');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.8428, longitude: 120.9864 });
    await page.goto(`/projects/${EXACT_PROJECT}#community`);
    const open = page.getByRole('button', { name: /Send (a|the first) report/ }).first();
    await open.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /location/i }).first().click();
    await expect(dialog.getByRole('status')).toContainText(/can report/i);
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    await dialog.getByRole('button', { name: 'No work happening' }).click();
    await dialog.getByRole('button', { name: 'Close' }).first().click();

    await open.click();
    await dialog.getByRole('button', { name: /location/i }).first().click();
    await expect(dialog.getByRole('status')).toContainText(/can report/i);
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(dialog).toContainText('We kept what you chose last time.');
    await expect(dialog.getByRole('button', { name: 'No work happening' })).toHaveAttribute('aria-pressed', 'true');
    await dialog.getByRole('button', { name: 'Start over' }).click();
    await expect(dialog.getByRole('button', { name: 'No work happening' })).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('help find a project (mocked)', () => {
  test('a verified visitor at the site sends a precise spot and one photo', async ({ page, context }, info) => {
    test.skip(!isPhone(info.project.name), 'phones');
    test.skip(!!process.env.E2E_PROD, 'run against the dev server');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.0, longitude: 121.0, accuracy: 12 });
    // Already verified on this device; uploads and the save are mocked, nothing is stored.
    await page.route('**/api/verify/status', (r) =>
      r.fulfill({ json: { verified: true, reporterId: 'cmreporter0001e2e', expiresAt: '2027-01-01T00:00:00Z' } }),
    );
    await page.route('**/api/reports/upload', (r) =>
      r.request().method() === 'GET'
        ? r.fulfill({ json: { mode: 'client-token' } })
        : r.fulfill({ json: { type: 'blob.generate-client-token', clientToken: 'vercel_blob_client_e2estore_token' } }),
    );
    await page.route('https://vercel.com/api/blob/**', (r) => {
      const pathname = new URL(r.request().url()).searchParams.get('pathname') ?? '';
      return r.fulfill({
        json: { url: `https://e2estore.private.blob.vercel-storage.com/${pathname}`, downloadUrl: '', pathname, contentType: 'image/jpeg', contentDisposition: 'inline' },
      });
    });
    let sent: Record<string, unknown> | null = null;
    await page.route(`**/api/projects/${UNCONFIRMED_PROJECT}/location`, (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ json: { visitors: 0, fixes: [] } });
      sent = r.request().postDataJSON();
      return r.fulfill({ status: 201, json: { status: 'saved', visitors: 1, people: null, radiusM: 150, reason: null } });
    });

    await page.goto(`/projects/${UNCONFIRMED_PROJECT}`);
    await page.getByRole('region', { name: 'Help find this project' }).getByRole('button', { name: /at the site/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Use my location' }).click();
    await expect(dialog.getByRole('status')).toContainText('precise to about 12 m');
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();

    await expect(dialog.getByRole('heading', { name: 'Take a photo of the site' })).toBeVisible();
    const send = dialog.getByRole('button', { name: 'Send my spot' });
    await expect(send).toBeDisabled();
    // A 1×1 JPEG.
    const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
    await dialog.locator('input[type=file]:not([capture])').setInputFiles({ name: 'site.jpg', mimeType: 'image/jpeg', buffer: jpeg });
    await expect(send).toBeEnabled({ timeout: 15_000 });
    await send.click();

    await expect(dialog.getByRole('heading', { name: 'Your spot is saved. Thank you!' })).toBeVisible();
    expect(sent).toMatchObject({ userLat: 14, userLng: 121, accuracyM: 12 });
    expect(String((sent as { photo?: string } | null)?.photo)).toMatch(new RegExp(`^proposals/${UNCONFIRMED_PROJECT}/cmreporter0001e2e/`));
  });

  test('a rough location reading cannot be sent', async ({ page, context }, info) => {
    test.skip(!isPhone(info.project.name), 'phones');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.0, longitude: 121.0, accuracy: 400 });
    await page.goto(`/projects/${UNCONFIRMED_PROJECT}`);
    await page.getByRole('region', { name: 'Help find this project' }).getByRole('button', { name: /at the site/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Use my location' }).click();
    await expect(dialog.getByRole('status')).toContainText('only precise to about 400 m');
    await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  });
});

test.describe('search and contractors', () => {
  test('search filters change the results and the address', async ({ page }, info) => {
    await page.goto('/search?q=bridge');
    await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible({ timeout: 15_000 });
    if (isPhone(info.project.name)) {
      await page.getByRole('button', { name: /^Filters/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Filter projects' });
      await sheet.getByLabel('Status').selectOption('Completed');
      await sheet.getByRole('button', { name: /^Show/ }).click();
      await expect(sheet).toBeHidden();
    } else {
      await page.getByLabel('Status').selectOption('Completed');
    }
    await expect(page).toHaveURL(/status=Completed/);
    await expect(page.getByRole('link').filter({ hasText: 'Completed' }).first()).toBeVisible();
  });

  test('search reads places and kinds of work as chips that can be removed', async ({ page }) => {
    await page.goto('/search?q=tulay%20sa%20cebu');
    const bridges = page.getByRole('button', { name: 'Remove Bridges' });
    const cebu = page.getByRole('button', { name: 'Remove Cebu (province)' });
    await expect(bridges).toBeVisible({ timeout: 15_000 });
    await expect(cebu).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible();

    await cebu.click();
    await expect(page).toHaveURL(/q=tulay(\+|%20)sa$/);
    await expect(page.getByRole('button', { name: 'Remove Bridges' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Remove Cebu/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Search for your exact words instead' }).click();
    await expect(page).toHaveURL(/q=%22tulay(\+|%20)sa%22/);
    await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(0);
  });

  test('says when the data cannot answer part of a search', async ({ page }) => {
    await page.goto('/search?q=late%20bridges');
    await expect(page.getByRole('note').filter({ hasText: 'target dates' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Remove Bridges' })).toBeVisible();
  });

  test('a contract ID goes straight to the project', async ({ page }) => {
    await page.goto(`/search?q=${EXACT_PROJECT}`);
    await expect(page).toHaveURL(new RegExp(`/projects/${EXACT_PROJECT}$`), { timeout: 15_000 });
  });

  test('a contractor opens their page, and its counts match the list', async ({ page }) => {
    await page.goto('/contractors?q=newbig');
    const row = page.getByRole('link', { name: /Newbig Four J Construction/i });
    await expect(row).toBeVisible({ timeout: 15_000 });
    const listed = Number((await row.textContent())!.match(/([\d,]+) projects?/)![1].replace(/,/g, ''));
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/contractors/${CONTRACTOR}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Newbig Four J Construction/i);
    await expect(page.getByRole('heading', { name: `Their projects (${listed.toLocaleString('en-PH')})` })).toBeVisible();

    // Filtering their projects to the cancelled ones lists exactly the cancelled count.
    const cancelled = await page.locator('dt', { hasText: /^Cancelled$/ }).locator('xpath=..').locator('dd').first().textContent();
    await page.getByRole('radiogroup', { name: 'Show projects' }).getByText('Cancelled').click();
    await expect(page.locator('section[aria-labelledby="their-projects"] ul > li')).toHaveCount(Number(cancelled));
  });

  test('the project page links to its contractor', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await page.getByRole('link', { name: /Newbig Four J Construction/i }).first().click();
    await expect(page).toHaveURL(new RegExp(`/contractors/${CONTRACTOR}$`), { timeout: 15_000 });
  });

});

test.describe('area report cards', () => {
  test('the region ranking opens a region, then a province, then a city', async ({ page }) => {
    await page.goto('/areas');
    await page.getByRole('region', { name: 'Warning signs by region' }).locator('a[href="/areas/central-luzon"]').click();
    await expect(page).toHaveURL(/\/areas\/central-luzon$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Region III (Central Luzon)');

    await page.getByRole('region', { name: 'Provinces' }).getByRole('link', { name: /^Bulacan/ }).click();
    await expect(page).toHaveURL(/\/areas\/central-luzon\/bulacan$/);
    await page.getByRole('region', { name: 'Cities and towns' }).getByRole('link', { name: /^City of Malolos/ }).click();
    await expect(page).toHaveURL(/\/areas\/central-luzon\/bulacan\/city-of-malolos$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('City of Malolos');
    await expect(page.getByText('City or town in Bulacan')).toBeVisible();
  });

  test('a province card counts the same not-started projects as search', async ({ page, request }) => {
    await page.goto('/areas/central-luzon/bulacan');
    const shown = await page.locator('dt', { hasText: /^Hasn’t started$/ }).locator('xpath=..').locator('dd').first().textContent();
    const res = await request.get('/api/projects?province=Bulacan&flag=neverStarted&limit=1');
    const { pagination } = await res.json();
    expect(Number(shown!.replace(/,/g, ''))).toBe(pagination.total);
  });

  test('the project page links to its province card', async ({ page }) => {
    await page.goto(`/projects/${EXACT_PROJECT}`);
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Bulacan' }).click();
    await expect(page).toHaveURL(/\/areas\/central-luzon\/bulacan$/, { timeout: 15_000 });
  });

  test('the map area panel opens the card for the picked area', async ({ page }, info) => {
    await page.goto(MALOLOS);
    if (isPhone(info.project.name)) {
      await page.getByRole('button', { name: /Area and map style/ }).click();
    }
    await page.getByRole('link', { name: 'City of Malolos report card' }).click();
    await expect(page).toHaveURL(/\/areas\/central-luzon\/bulacan\/city-of-malolos$/, { timeout: 15_000 });
  });

  test('old links and other spellings redirect; unknown areas are not found', async ({ page }) => {
    await page.goto('/regions/Region%20III%20(Central%20Luzon)');
    await expect(page).toHaveURL(/\/areas\/central-luzon$/);
    await page.goto('/areas/region-iv-a/batangas');
    await expect(page).toHaveURL(/\/areas\/calabarzon\/batangas$/);
    const missing = await page.goto('/areas/atlantis');
    expect(missing?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: "We couldn't find this area" })).toBeVisible();
  });
});
