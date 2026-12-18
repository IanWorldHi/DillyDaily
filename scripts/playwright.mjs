// Runs the Playwright CLI with its browsers kept inside this repo
// (node_modules/playwright-core/.local-browsers) instead of the user's global cache.
// Usage: node scripts/playwright.mjs <playwright args...>   (see the "e2e" scripts in package.json)
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import process from 'node:process';

const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');

const { status, error } = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '0' },
});
if (error) throw error;
process.exit(status ?? 1);
