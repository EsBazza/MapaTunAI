import { defineConfig, devices } from '@playwright/test';

/**
 * Viewport and device tests. Every test runs through `e2e/fixtures.ts`, which
 * blocks all non-GET API calls unless a test mocks them explicitly, so no SMS is
 * sent and nothing is written even if DATABASE_URL points at production.
 *
 * In CI the app is built first and served with `next start` (faster, and it is
 * what users get). Locally the dev server is reused if one is already running.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  // Screenshots are for design review, not pass/fail: only `npm run test:e2e:shots` runs them.
  testIgnore: process.env.npm_lifecycle_event === 'test:e2e:shots' || process.env.SHOTS_DIR ? [] : ['**/screens.spec.ts'],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e/.report' }]],
  outputDir: 'e2e/.results',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'iphone-se', use: { ...devices['iPhone SE'] } },
    { name: 'iphone-14', use: { ...devices['iPhone 14'] } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
    { name: 'ipad-mini', use: { ...devices['iPad Mini'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: process.env.CI ? `npm run start -- -p ${PORT}` : `npm run dev -- -p ${PORT}`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
