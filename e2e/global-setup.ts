// Builds the extension once per run in e2e mode: DILLY_E2E=1 makes the build grant every catalog
// site in host_permissions, so tests never hit Chrome's permission prompt (which automation
// can't click). Output goes to dist-e2e/ so it can never be mistaken for a release build.
// Set DILLY_E2E_SKIP_BUILD=1 to reuse an existing dist-e2e/ while iterating on tests.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION_DIR, ROOT, VITE_CLI } from './support/paths';

export default function globalSetup(): void {
  if (!process.env.DILLY_E2E_SKIP_BUILD) {
    const { status, error } = spawnSync(
      process.execPath,
      [VITE_CLI, 'build', '--outDir', EXTENSION_DIR, '--emptyOutDir', '--logLevel', 'warn'],
      { cwd: ROOT, stdio: 'inherit', env: { ...process.env, DILLY_E2E: '1' } },
    );
    if (error) throw error;
    if (status !== 0) throw new Error(`e2e build failed (exit ${status})`);
  }

  const manifestPath = join(EXTENSION_DIR, 'manifest.json');
  if (!existsSync(manifestPath))
    throw new Error(`${manifestPath} is missing: the e2e build did not run`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    host_permissions?: string[];
  };
  if (!manifest.host_permissions?.length) {
    throw new Error(
      'dist-e2e is not an e2e build (no host_permissions): is DILLY_E2E wired into vite.config.ts?',
    );
  }
}
