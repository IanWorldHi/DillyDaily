import { defineConfig } from '@playwright/test';

// Browsers live inside the repo (node_modules/playwright-core/.local-browsers), never in a global
// cache. Set here as well as in scripts/playwright.mjs so `npx playwright test` behaves the same.
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';

const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // Builds the e2e variant of the extension (DILLY_E2E=1) into dist-e2e/ before any test runs.
  globalSetup: './e2e/global-setup.ts',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // Every test launches its own Chromium with a fresh profile, so tests are independent.
  fullyParallel: true,
  workers: CI ? 2 : undefined,
  retries: CI ? 1 : 0,
  forbidOnly: CI,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
