import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeChrome, type FakeChrome } from '../test/fakeChrome';
import { getResults } from '../data/repo';
import { local } from '../data/storage';
import { route } from './router';

const WORDLE = 'Wordle 1 971 2/6';
const share = (text = WORDLE, percentile: number | null = null) => ({
  type: 'SHARE_CAPTURED',
  text,
  percentile,
});
const WORDLE_PAGE = 'https://www.nytimes.com/games/wordle/index.html';

let fake: FakeChrome;
beforeEach(() => {
  fake = installFakeChrome();
});

describe('route: extension pages', () => {
  it('runs valid commands', async () => {
    const reply = await route(
      { type: 'PASTE_SHARE', text: WORDLE },
      fake.pageSender('options.html'),
    );
    expect(reply).toMatchObject({ ok: true, data: { name: 'Wordle', duplicate: false } });
  });

  it('rejects malformed commands without running anything', async () => {
    for (const msg of [
      null,
      { type: 'NOPE' },
      { type: 'ADD_DAILY', gameId: '../x' },
      { type: 'SET_THEME', theme: 'x' },
    ]) {
      expect(await route(msg, fake.pageSender())).toMatchObject({
        ok: false,
        error: { code: 'invalid-message' },
      });
    }
    expect(await route(share(), fake.pageSender())).toMatchObject({
      ok: false,
      error: { code: 'invalid-message' },
    });
  });

  it('works end to end through chrome.runtime.sendMessage', async () => {
    fake.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      const reply = route(msg, sender);
      if (!reply) return false;
      void reply.then(sendResponse);
      return true;
    });
    expect(await chrome.runtime.sendMessage({ type: 'MARK_DONE', gameId: 'mini' })).toMatchObject({
      ok: true,
    });
  });
});

describe('route: trust', () => {
  it('ignores messages from other extensions', () => {
    expect(
      route({ type: 'DELETE_ALL_DATA' }, { ...fake.pageSender(), id: 'someone-else' }),
    ).toBeNull();
    expect(route(share(), { ...fake.contentSender(WORDLE_PAGE), id: 'someone-else' })).toBeNull();
    expect(route(share(), { url: WORDLE_PAGE })).toBeNull();
  });

  it('forbids commands from content scripts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await local.set('results', []);
    const reply = await route({ type: 'DELETE_ALL_DATA' }, fake.contentSender(WORDLE_PAGE));
    expect(reply).toMatchObject({ ok: false, error: { code: 'forbidden' } });
    expect(warn).toHaveBeenCalled();
    expect(await local.get('results')).toEqual([]);
  });

  it('a page URL that merely mentions the extension id is still a content script', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const sender = fake.contentSender(
      `https://evil.example/chrome-extension://${chrome.runtime.id}/`,
    );
    expect(await route({ type: 'EXPORT_DATA' }, sender)).toMatchObject({
      ok: false,
      error: { code: 'forbidden' },
    });
  });

  it('rejects malformed shares', async () => {
    const sender = fake.contentSender(WORDLE_PAGE);
    for (const msg of [share(''), share('x'.repeat(5001)), share(WORDLE, 101)]) {
      expect(await route(msg, sender)).toMatchObject({
        ok: false,
        error: { code: 'invalid-message' },
      });
    }
  });
});

describe('route: shares from content scripts', () => {
  it('stores a share from the game site and names it for the toast', async () => {
    const reply = await route(share(), fake.contentSender(WORDLE_PAGE));
    expect(reply).toEqual({ ok: true, data: { name: 'Wordle', display: '2/6', duplicate: false } });
    expect((await getResults())[0]).toMatchObject({ gameId: 'wordle', source: 'auto' });
    expect(fake.badge.text).toBe('✓');
    expect(await route(share(), fake.contentSender(WORDLE_PAGE))).toMatchObject({
      data: { duplicate: true },
    });
  });

  it('rejects a share from another site', async () => {
    const reply = await route(share(), fake.contentSender('https://krillion.io/'));
    expect(reply).toMatchObject({ ok: false, error: { code: 'host-mismatch' } });
    expect(await getResults()).toEqual([]);
  });

  it('uses the sender origin, not anything in the message', async () => {
    const sender = { ...fake.contentSender(WORDLE_PAGE), origin: 'https://evil.example' };
    expect(await route({ ...share(), url: WORDLE_PAGE }, sender)).toMatchObject({
      error: { code: 'host-mismatch' },
    });
  });

  it('falls back to the sender URL when there is no origin, and requires https', async () => {
    const noOrigin = { ...fake.contentSender(WORDLE_PAGE), origin: undefined };
    expect(await route(share(), noOrigin)).toMatchObject({ ok: true });
    const http = fake.contentSender('http://www.nytimes.com/games/wordle/index.html');
    expect(await route(share('Wordle 1 972 3/6'), http)).toMatchObject({
      error: { code: 'host-mismatch' },
    });
  });

  it('rejects shares from subframes and from senders without a tab', async () => {
    const subframe = fake.contentSender(WORDLE_PAGE, { frameId: 3 });
    expect(await route(share(), subframe)).toMatchObject({
      ok: false,
      error: { code: 'forbidden' },
    });
    const noTab = { ...fake.contentSender(WORDLE_PAGE), tab: undefined };
    expect(await route(share(), noTab)).toMatchObject({ ok: false, error: { code: 'forbidden' } });
    expect(await getResults()).toEqual([]);
  });

  it('reports unrecognised text', async () => {
    expect(await route(share('Wordle is fun'), fake.contentSender(WORDLE_PAGE))).toMatchObject({
      ok: false,
      error: { code: 'unrecognized' },
    });
  });

  it('never sends error details to a content script', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.storage.local.get.mockRejectedValue(new Error('secret internals at /path/file.ts:12'));
    expect(await route(share(), fake.contentSender(WORDLE_PAGE))).toEqual({
      ok: false,
      error: { code: 'internal', message: 'Could not save the share.' },
    });
  });
});
