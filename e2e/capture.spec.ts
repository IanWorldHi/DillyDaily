// Share capture on game pages: the content-script hook -> relay -> background -> storage -> badge.
// Game sites are local fixture pages served at the real URLs, so the same match patterns apply.

import {
  connectionsShare,
  krillionShare,
  todayKey,
  wordleShare,
  worldleShare,
} from './support/shares';
import { expect, test, type GameFixture } from './support/extension';

const WORLDLE: GameFixture = {
  url: 'https://worldle.teuteuf.fr/',
  title: 'Worldle',
  method: 'clipboard',
  share: worldleShare(),
};

const WORDLE: GameFixture = {
  url: 'https://www.nytimes.com/games/wordle/index.html',
  title: 'Wordle',
  method: 'copy-event',
  share: wordleShare(),
};

const CONNECTIONS: GameFixture = {
  url: 'https://www.nytimes.com/games/connections',
  title: 'Connections',
  method: 'execCommand',
  share: connectionsShare(),
};

const KRILLION: GameFixture = {
  url: 'https://krillion.io/',
  title: 'Krillion',
  method: 'clipboard',
  share: krillionShare(),
  extra: "Better than 87% of today's players",
};

// Default list has 7 dailies, so the badge starts at 7 and drops by one per game played today.
const DEFAULT_COUNT = 7;

test.describe('share capture', () => {
  const cases: [GameFixture, string, string][] = [
    [WORLDLE, 'worldle', '3/6'],
    [WORDLE, 'wordle', '4/6'],
    [CONNECTIONS, 'connections', '1 mistake'],
  ];

  for (const [game, gameId, display] of cases) {
    test(`captures ${game.title} via ${game.method}`, async ({ ext }) => {
      const host = new URL(game.url).hostname;
      await ext.waitForCapture(host);
      await expect.poll(() => ext.badge()).toBe(String(DEFAULT_COUNT));

      const page = await ext.share(game);

      await expect.poll(async () => (await ext.results()).map((r) => r.gameId)).toEqual([gameId]);
      // The relay's confirmation toast (a closed shadow root on <html>, shown for 2.5 s).
      await expect(page.locator('html > div')).toBeAttached();
      const [result] = await ext.results();
      expect(result).toMatchObject({
        gameId,
        dayKey: todayKey(),
        display,
        source: 'auto',
        raw: game.share,
      });
      // The badge shows a tick for ~2 s after a capture, then the new count.
      await expect.poll(() => ext.badge(), { timeout: 10_000 }).toBe(String(DEFAULT_COUNT - 1));
    });
  }

  test('keeps the percentile Krillion shows on its results page', async ({ ext }) => {
    await ext.waitForCapture('krillion.io');
    await ext.share(KRILLION);
    await expect.poll(async () => (await ext.results()).length).toBe(1);
    const [result] = await ext.results();
    expect(result).toMatchObject({ gameId: 'krillion', score: 365, percentile: 87 });
  });

  test('sharing the same result twice stores it once', async ({ ext }) => {
    await ext.waitForCapture('worldle.teuteuf.fr');
    const page = await ext.share(WORLDLE);
    await expect.poll(async () => (await ext.results()).length).toBe(1);
    // Past the hook's 2 s repeat filter, so the background's dedupe is what's tested.
    await page.waitForTimeout(2_100);
    await page.getByRole('button', { name: 'Share' }).click();
    await page.waitForTimeout(1_000);
    expect(await ext.results()).toHaveLength(1);
  });
});

test.describe('untrusted pages', () => {
  test('a site without access captures nothing, even with a forged hook message', async ({
    ext,
  }) => {
    await ext.waitForCapture('worldle.teuteuf.fr');
    expect(await ext.registeredMatches()).not.toContainEqual(
      expect.stringContaining('evil.example'),
    );

    await ext.serveEvil('https://evil.example/', worldleShare());
    const page = await ext.context.newPage();
    await page.goto('https://evil.example/');
    await page.getByRole('button', { name: 'Attack' }).click();
    await expect(page.getByRole('status')).toHaveText('done');

    // Control: a real capture afterwards proves the pipeline was live the whole time.
    await ext.share(WORLDLE);
    await expect.poll(async () => (await ext.results()).length).toBe(1);
    const results = await ext.results();
    expect(results.map((r) => r.gameId)).toEqual(['worldle']);
    expect(results[0]!.percentile).toBeNull();
  });

  test("a game site cannot report another game's score", async ({ ext }) => {
    await ext.waitForCapture('worldle.teuteuf.fr');
    // Worldle's page copies a *Wordle* share: the hook forwards it, the background must refuse it
    // because www.nytimes.com, not worldle.teuteuf.fr, is Wordle's host.
    const page = await ext.share({ ...WORLDLE, share: wordleShare() });
    // Also forge the hook's window message directly from page script.
    await page.evaluate(
      (text) =>
        window.postMessage({ source: 'dilly-hook', type: 'share', text, percentile: 50 }, '*'),
      connectionsShare(),
    );
    await page.waitForTimeout(1_500);
    expect(await ext.results()).toEqual([]);
    expect(await ext.badge()).toBe(String(DEFAULT_COUNT));
  });
});
