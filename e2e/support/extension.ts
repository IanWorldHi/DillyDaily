// Playwright fixtures for driving the real extension in Chromium.
//
// Each test gets a fresh browser profile with the e2e build loaded (see global-setup.ts), all
// network access blocked except the fixture pages we serve at real game URLs, and an `ext`
// helper for reading extension state from the service worker.

import {
  test as base,
  expect,
  chromium,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Command } from '../../src/shared/messages';
import type { ArcadeStats, Result, Settings } from '../../src/shared/types';
import { EXTENSION_DIR, FIXTURES_DIR } from './paths';

export type CopyMethod = 'clipboard' | 'execCommand' | 'copy-event';

export interface GameFixture {
  /** The game's real URL; the page is served from a local fixture instead. */
  url: string;
  title: string;
  method: CopyMethod;
  share: string;
  /** Extra page text (e.g. Krillion's "Better than X% of today's players"). */
  extra?: string;
}

/** JSON safe to drop inside a <script> element. */
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function fixtureHtml(file: string, vars: Record<string, string>): string {
  let html = readFileSync(join(FIXTURES_DIR, file), 'utf8');
  for (const [key, value] of Object.entries(vars)) html = html.replaceAll(`__${key}__`, value);
  return html;
}

export class Extension {
  constructor(
    readonly context: BrowserContext,
    readonly id: string,
  ) {}

  url(path: string): string {
    return `chrome-extension://${this.id}/${path}`;
  }

  /** The extension's service worker, waiting for Chrome to (re)start it if needed. */
  async worker(): Promise<Worker> {
    const live = this.context.serviceWorkers().find((w) => w.url().startsWith(this.url('')));
    return live ?? this.context.waitForEvent('serviceworker');
  }

  async results(): Promise<Result[]> {
    const worker = await this.worker();
    const { results } = await worker.evaluate(() => chrome.storage.local.get('results'));
    return (results as Result[] | undefined) ?? [];
  }

  async settings(): Promise<Settings | undefined> {
    const worker = await this.worker();
    const { settings } = await worker.evaluate(() => chrome.storage.sync.get('settings'));
    return settings as Settings | undefined;
  }

  async arcade(): Promise<ArcadeStats | undefined> {
    const worker = await this.worker();
    const { arcade } = await worker.evaluate(() => chrome.storage.local.get('arcade'));
    return arcade as ArcadeStats | undefined;
  }

  async badge(): Promise<string> {
    const worker = await this.worker();
    return worker.evaluate(() => chrome.action.getBadgeText({}));
  }

  /** Match patterns of the content scripts the background has registered. */
  async registeredMatches(): Promise<string[]> {
    const worker = await this.worker();
    const scripts = await worker.evaluate(() => chrome.scripting.getRegisteredContentScripts());
    return scripts.flatMap((s) => s.matches ?? []);
  }

  /** Waits until the background has registered capture scripts for `host`. */
  async waitForCapture(host: string): Promise<void> {
    await expect
      .poll(
        async () => (await this.registeredMatches()).some((m) => m.startsWith(`https://${host}/`)),
        {
          message: `content scripts registered for ${host}`,
        },
      )
      .toBe(true);
  }

  /**
   * Sends a command the way the popup does (an extension page -> the background), so it goes
   * through the real router and validation. Returns the reply.
   */
  async send(command: Command): Promise<unknown> {
    const page = await this.context.newPage();
    try {
      await page.goto(this.url('index.html'));
      return await page.evaluate((cmd) => chrome.runtime.sendMessage(cmd), command);
    } finally {
      await page.close();
    }
  }

  /** Opens the popup as a tab at the popup's real size. */
  async openPopup(): Promise<Page> {
    const page = await this.context.newPage();
    await page.setViewportSize({ width: 360, height: 560 });
    await page.goto(this.url('index.html'));
    return page;
  }

  async openOptions(hash = ''): Promise<Page> {
    const page = await this.context.newPage();
    await page.goto(this.url(`options.html${hash}`));
    return page;
  }

  /** Serves a fixture game page at the game's real URL (document requests only). */
  async serveGame(game: GameFixture): Promise<void> {
    const html = fixtureHtml('game.html', {
      TITLE: escapeHtml(game.title),
      METHOD: game.method,
      EXTRA: escapeHtml(game.extra ?? ''),
      SHARE_JSON: scriptJson(game.share),
    });
    await this.serve(game.url, html);
  }

  /** Serves the hostile page (forged hook message + clipboard copy) at `url`. */
  async serveEvil(url: string, share: string): Promise<void> {
    await this.serve(url, fixtureHtml('evil.html', { SHARE_JSON: scriptJson(share) }));
  }

  private async serve(url: string, html: string): Promise<void> {
    const { origin } = new URL(url);
    await this.context.route(
      (u) => u.origin === origin,
      (route) =>
        route.request().resourceType() === 'document'
          ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
          : route.fulfill({ status: 404, body: '' }),
    );
  }

  /** Opens a served game page and clicks its Share button. */
  async share(game: GameFixture): Promise<Page> {
    await this.serveGame(game);
    const page = await this.context.newPage();
    await page.goto(game.url);
    await page.getByRole('button', { name: 'Share' }).click();
    return page;
  }
}

export const test = base.extend<{ ext: Extension }>({
  // A persistent profile, with extensions enabled (Playwright passes --disable-extensions by
  // default). Must be Playwright's bundled Chromium (channel 'chromium'): its new headless mode
  // runs extensions; branded Chrome and the old headless shell don't.
  context: async ({ headless }, use, testInfo) => {
    const context = await chromium.launchPersistentContext(testInfo.outputPath('profile'), {
      channel: 'chromium',
      headless,
      ignoreDefaultArgs: ['--disable-extensions'],
      // Recent Chromium ignores --load-extension; unpacked extensions are loaded over CDP instead.
      args: ['--enable-unsafe-extension-debugging'],
    });
    // Hermetic: nothing reaches the real internet. Routes added later (fixture pages) win.
    await context.route(
      (u) => u.protocol === 'http:' || u.protocol === 'https:',
      (route) => route.abort('blockedbyclient'),
    );
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await use(context);
    await context.close();
  },

  ext: async ({ context }, use) => {
    const browser = context.browser();
    if (!browser) throw new Error('No browser handle for the persistent context');
    const cdp = await browser.newBrowserCDPSession();
    const { id } = await cdp.send('Extensions.loadUnpacked', { path: EXTENSION_DIR });
    await cdp.detach();
    const ext = new Extension(context, id);
    await ext.worker(); // installed and running
    // The background opens onboarding on install, and Chrome may reuse a blank tab for it. Wait
    // for that tab first so it can't take over a page a test has just opened.
    await expect
      .poll(() => context.pages().some((p) => p.url().startsWith(ext.url('options.html'))), {
        message: 'onboarding tab opened on install',
      })
      .toBe(true);
    await use(ext);
  },
});

export { expect };
