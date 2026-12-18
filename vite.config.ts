// Builds the whole extension into dist/ with one `vite build`:
//   - the main build: popup (index.html) and options page (options.html), plus manifest.json;
//   - then, from the plugin below, three single-file builds that must not share chunks:
//     background.js (ES module worker) and content/hook-main.js + content/relay.js (classic
//     IIFE scripts: content scripts can't use `import`).
// `vite build --watch` rebuilds all of it when any extension source file changes.

import { defineConfig, build, type InlineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createManifest } from './manifest.config';

const root = fileURLToPath(new URL('.', import.meta.url));
const fromRoot = (path: string) => resolve(root, path);
const pkg = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8')) as { version: string };

function manifestPlugin(): Plugin {
  return {
    name: 'dilly-manifest',
    apply: 'build',
    generateBundle() {
      const e2e = process.env.DILLY_E2E === '1';
      const manifest = createManifest({ version: pkg.version, e2e });
      if (!e2e && manifest.host_permissions) this.error('host_permissions in a non-E2E build');
      if (e2e) this.warn('DILLY_E2E=1: all game sites granted up front. Never ship this build.');
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: `${JSON.stringify(manifest, null, 2)}\n`,
      });
    },
  };
}

const SINGLE_FILE_ENTRIES = [
  { entry: 'src/background/index.ts', fileName: 'background.js', format: 'es' },
  { entry: 'src/content/hookMain.ts', fileName: 'content/hook-main.js', format: 'iife' },
  { entry: 'src/content/relay.ts', fileName: 'content/relay.js', format: 'iife' },
] as const;

// Everything the single-file entries can import, so watch mode rebuilds them on change.
const WATCHED_DIRS = ['src/background', 'src/content', 'src/data', 'src/lib', 'src/shared'];

function singleFileBuildsPlugin(): Plugin {
  let outDir = 'dist';
  let watch = false;
  return {
    name: 'dilly-single-file-builds',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      watch = Boolean(config.build.watch);
    },
    buildStart() {
      if (!watch) return;
      for (const dir of WATCHED_DIRS) {
        for (const file of readdirSync(fromRoot(dir), { recursive: true, encoding: 'utf8' })) {
          if (/\.ts$/.test(file) && !/\.test\.ts$/.test(file))
            this.addWatchFile(join(fromRoot(dir), file));
        }
      }
    },
    async closeBundle() {
      for (const { entry, fileName, format } of SINGLE_FILE_ENTRIES) {
        const config: InlineConfig = {
          configFile: false,
          root,
          publicDir: false,
          logLevel: 'warn',
          build: {
            outDir,
            emptyOutDir: false,
            copyPublicDir: false,
            // The worker runs once per wake-up and the scripts are tiny: no need for maps in a release.
            sourcemap: false,
            lib: {
              entry: fromRoot(entry),
              formats: [format],
              name: 'dilly',
              fileName: () => fileName,
            },
          },
        };
        await build(config);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), manifestPlugin(), singleFileBuildsPlugin()],
  build: {
    rolldownOptions: {
      input: {
        popup: fromRoot('index.html'),
        options: fromRoot('options.html'),
      },
    },
  },
});
