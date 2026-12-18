import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const ROOT = fromRoot('');

/** Unpacked e2e build of the extension (see global-setup.ts). */
export const EXTENSION_DIR = fromRoot('dist-e2e');

/** Static fixture pages served in place of real game sites. */
export const FIXTURES_DIR = fromRoot('e2e/fixtures');

export const VITE_CLI = fromRoot('node_modules/vite/bin/vite.js');
