// The extension manifest, generated at build time (see vite.config.ts) so the version comes from
// package.json and site origins come from the game catalog.
//
// No host_permissions and no static content scripts: the user grants each game's site when they
// add it, and the background registers content scripts only for granted sites.

import { CATALOG } from './src/lib/catalog';
import { originsFor } from './src/shared/hosts';

export interface ManifestOptions {
  version: string;
  /**
   * Playwright builds only (DILLY_E2E=1): also grant every game origin up front, because tests
   * can't click Chrome's permission prompt. Never set for a release.
   */
  e2e?: boolean;
}

/** Every origin any catalog game may need. */
export function gameOrigins(): string[] {
  return [...new Set(CATALOG.flatMap(originsFor))];
}

export function createManifest({
  version,
  e2e = false,
}: ManifestOptions): chrome.runtime.ManifestV3 {
  const origins = gameOrigins();
  return {
    manifest_version: 3,
    name: 'DillyDaily',
    short_name: 'DillyDaily',
    description: 'Tracks your daily web games: streaks, best scores and how you stack up.',
    version,
    minimum_chrome_version: '120',
    icons: { 16: 'icon16.png', 48: 'icon48.png', 128: 'icon128.png' },
    action: { default_popup: 'index.html' },
    options_ui: { page: 'options.html', open_in_tab: true },
    background: { service_worker: 'background.js', type: 'module' },
    permissions: ['storage', 'alarms', 'scripting'],
    optional_host_permissions: origins,
    ...(e2e ? { host_permissions: origins } : {}),
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none'",
    },
  };
}
