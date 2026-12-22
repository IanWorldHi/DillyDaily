import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeChrome, type FakeChrome } from '../test/fakeChrome';
import { LIMITS } from '../shared/messages';
import { originFor } from '../shared/hosts';
import type { ExportFile, Result } from '../shared/types';
import {
  getArcade,
  getImages,
  getProfile,
  getResults,
  getSettings,
  recordArcadeRun,
} from '../data/repo';
import { local, sync } from '../data/storage';
import { handleCommand } from './commands';

const WORDLE = 'Wordle 1 971 2/6';
const KRILLION = 'Krillion #103 🦐\n365\n\n🏮🦑🫧🐟🦑🦑🦑';
const NYT = originFor('www.nytimes.com');
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const PNG2 = 'data:image/png;base64,AAAABBBB';
const KRILL = [originFor('krillion.io'), originFor('www.krillion.io')];

let fake: FakeChrome;
beforeEach(() => {
  fake = installFakeChrome();
});

const okData = async <T>(reply: Promise<{ ok: true; data: T } | { ok: false; error: unknown }>) => {
  const r = await reply;
  assert(r.ok, `expected ok, got ${JSON.stringify(r)}`);
  return r.data;
};

const result = (over: Partial<Result> = {}): Result => ({
  id: 'r1',
  playerId: 'p1',
  gameId: 'wordle',
  puzzleId: '1971',
  dayKey: '2026-01-11',
  score: 2,
  failed: false,
  display: '2/6',
  raw: WORDLE,
  source: 'paste',
  percentile: null,
  createdAt: 1,
  v: 1,
  ...over,
});

describe('results commands', () => {
  it('PASTE_SHARE stores the share and names the game; duplicates are flagged', async () => {
    const first = await okData(handleCommand({ type: 'PASTE_SHARE', text: WORDLE }));
    expect(first).toMatchObject({
      name: 'Wordle',
      duplicate: false,
      result: { source: 'paste', raw: WORDLE },
    });
    const again = await okData(handleCommand({ type: 'PASTE_SHARE', text: WORDLE }));
    expect(again.duplicate).toBe(true);
    expect(await getResults()).toHaveLength(1);
  });

  it('PASTE_SHARE rejects text it cannot parse', async () => {
    expect(await handleCommand({ type: 'PASTE_SHARE', text: 'hello' })).toMatchObject({
      ok: false,
      error: { code: 'unrecognized' },
    });
  });

  it('MARK_DONE / UNDO_TODAY', async () => {
    const done = await okData(handleCommand({ type: 'MARK_DONE', gameId: 'mini' }));
    expect(done.result).toMatchObject({ gameId: 'mini', source: 'manual', display: '✓' });
    expect(await okData(handleCommand({ type: 'UNDO_TODAY', gameId: 'mini' }))).toEqual({
      removed: 1,
    });
    expect(await handleCommand({ type: 'MARK_DONE', gameId: 'nope' })).toMatchObject({
      ok: false,
      error: { code: 'unknown-game' },
    });
  });
});

describe('list commands', () => {
  it('ADD_DAILY adds known games even without site access, rejects unknown ones', async () => {
    const { settings } = await okData(handleCommand({ type: 'ADD_DAILY', gameId: 'bandle' }));
    expect(settings.dailies.at(-1)).toBe('bandle');
    expect(await handleCommand({ type: 'ADD_DAILY', gameId: 'nope' })).toMatchObject({
      ok: false,
      error: { code: 'unknown-game' },
    });
  });

  it('REMOVE_DAILY releases a site no remaining game needs, and keeps shared ones', async () => {
    await fake.grant([NYT, ...KRILL]);
    // Defaults track wordle, connections and mini on www.nytimes.com.
    const { settings } = await okData(handleCommand({ type: 'REMOVE_DAILY', gameId: 'wordle' }));
    expect(settings.dailies).not.toContain('wordle');
    expect(fake.granted.has(NYT)).toBe(true);

    await handleCommand({ type: 'REMOVE_DAILY', gameId: 'krillion' });
    expect(KRILL.some((o) => fake.granted.has(o))).toBe(false);
    expect(fake.scriptsById.get('dilly-hook')?.matches).toEqual([
      'https://www.nytimes.com/games/*',
      'https://www.nytimes.com/crosswords/*',
    ]);

    await handleCommand({ type: 'REMOVE_DAILY', gameId: 'connections' });
    expect(fake.granted.has(NYT)).toBe(true);
    await handleCommand({ type: 'REMOVE_DAILY', gameId: 'mini' });
    expect(fake.granted.has(NYT)).toBe(false);
    expect(fake.scriptsById.size).toBe(0);
  });

  it('REMOVE_DAILY still succeeds when Chrome refuses to release a site', async () => {
    await fake.grant(KRILL);
    fake.permissions.remove.mockRejectedValueOnce(
      new Error('You cannot remove required permissions.'),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect((await handleCommand({ type: 'REMOVE_DAILY', gameId: 'krillion' })).ok).toBe(true);
  });

  it('MOVE_DAILY, SET_THEME, COMPLETE_ONBOARDING', async () => {
    const moved = await okData(
      handleCommand({ type: 'MOVE_DAILY', gameId: 'connections', dir: -1 }),
    );
    expect(moved.settings.dailies.slice(0, 2)).toEqual(['connections', 'wordle']);
    const themed = await okData(handleCommand({ type: 'SET_THEME', theme: 'midnight' }));
    expect(themed.settings).toMatchObject({ theme: 'midnight', dailies: moved.settings.dailies });
    const onboarded = await okData(handleCommand({ type: 'COMPLETE_ONBOARDING' }));
    expect(onboarded.settings).toMatchObject({ theme: 'midnight', onboarded: true });
  });

  it('ADD_CUSTOM_GAME adds a game and caps how many there can be', async () => {
    const { game, settings } = await okData(
      handleCommand({ type: 'ADD_CUSTOM_GAME', name: 'Golf', better: 'lower' }),
    );
    expect(game).toMatchObject({ name: 'Golf', custom: true });
    expect(settings.dailies.at(-1)).toBe(game.id);

    for (let i = 1; i < LIMITS.customGames; i++)
      await handleCommand({ type: 'ADD_CUSTOM_GAME', name: `G${i}` });
    expect((await getSettings()).customGames).toHaveLength(LIMITS.customGames);
    expect(await handleCommand({ type: 'ADD_CUSTOM_GAME', name: 'One more' })).toMatchObject({
      ok: false,
      error: { code: 'invalid-input' },
    });
  });

  it('reports a full sync item as quota, without changing settings', async () => {
    const long = `https://example.com/${'x'.repeat(450)}`;
    let reply;
    for (let i = 0; i < LIMITS.customGames; i++) {
      reply = await handleCommand({ type: 'ADD_CUSTOM_GAME', name: `Game ${i}`, url: long });
      if (!reply.ok) break;
    }
    expect(reply).toMatchObject({ ok: false, error: { code: 'quota' } });
    const stored = await sync.get('settings');
    expect(JSON.stringify(stored).length).toBeLessThan(8192);
  });

  it('maps a quota error thrown by Chrome to quota', async () => {
    await getSettings();
    fake.storage.sync.set.mockRejectedValueOnce(
      new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded'),
    );
    expect(await handleCommand({ type: 'SET_THEME', theme: 'midnight' })).toMatchObject({
      ok: false,
      error: { code: 'quota' },
    });
  });
});

describe('custom game icons', () => {
  const addGame = async (extra = {}) =>
    (await okData(handleCommand({ type: 'ADD_CUSTOM_GAME', name: 'Darts', ...extra }))).game;

  it('ADD_CUSTOM_GAME stores the icon in settings and the picture in local storage', async () => {
    const icon = { glyph: 'rocket', color: '#2b8ad9' } as const;
    const game = await addGame({ icon, image: PNG });
    expect(game.icon).toEqual(icon);
    expect((await getSettings()).customGames[0]?.icon).toEqual(icon);
    expect(await local.get('images')).toEqual({ [game.id]: PNG });
    expect(JSON.stringify(await sync.get('settings'))).not.toContain('base64');
  });

  it('SET_CUSTOM_ICON replaces the icon and sets or removes the picture', async () => {
    const game = await addGame();
    const icon = { glyph: null, color: '#ff3d9a' };
    const set = await okData(
      handleCommand({ type: 'SET_CUSTOM_ICON', id: game.id, icon, image: PNG }),
    );
    expect(set.settings.customGames[0]?.icon).toEqual(icon);
    expect(set.images).toEqual({ [game.id]: PNG });
    const cleared = await okData(
      handleCommand({ type: 'SET_CUSTOM_ICON', id: game.id, icon, image: null }),
    );
    expect(cleared.images).toEqual({});
    expect(await getImages()).toEqual({});
  });

  it('SET_CUSTOM_ICON rejects unknown and catalog ids', async () => {
    const icon = { glyph: 'star', color: '#123456' } as const;
    for (const id of ['custom-nope-123', 'wordle']) {
      expect(await handleCommand({ type: 'SET_CUSTOM_ICON', id, icon, image: PNG })).toMatchObject({
        ok: false,
        error: { code: 'unknown-game' },
      });
    }
    expect(await getImages()).toEqual({});
  });

  it('removing a custom game deletes its picture', async () => {
    const keep = await addGame({ image: PNG });
    const gone = await addGame({ name: 'Golf', image: PNG2 });
    await handleCommand({ type: 'REMOVE_DAILY', gameId: gone.id });
    expect(await getImages()).toEqual({ [keep.id]: PNG });
  });

  it('DELETE_ALL_DATA removes pictures too', async () => {
    await addGame({ image: PNG });
    await handleCommand({ type: 'DELETE_ALL_DATA' });
    expect(await getImages()).toEqual({});
  });

  it('round-trips pictures through EXPORT_DATA and IMPORT_DATA', async () => {
    const game = await addGame({ icon: { glyph: 'cat', color: '#112233' }, image: PNG });
    const { file } = await okData(handleCommand({ type: 'EXPORT_DATA' }));
    expect(file.images).toEqual({ [game.id]: PNG });
    await handleCommand({ type: 'DELETE_ALL_DATA' });
    await okData(handleCommand({ type: 'IMPORT_DATA', file }));
    expect(await getImages()).toEqual({ [game.id]: PNG });
    expect((await getSettings()).customGames[0]?.icon).toEqual({ glyph: 'cat', color: '#112233' });
  });

  it('IMPORT_DATA drops invalid pictures and pictures of games not in the file', async () => {
    const game = await addGame({ image: PNG });
    const { file } = await okData(handleCommand({ type: 'EXPORT_DATA' }));
    const other = 'custom-other-999999';
    await okData(
      handleCommand({
        type: 'IMPORT_DATA',
        file: { ...file, images: { [game.id]: 'javascript:alert(1)', [other]: PNG2 } },
      }),
    );
    // The bad replacement is dropped (the stored picture stays); the orphan is not imported.
    expect(await getImages()).toEqual({ [game.id]: PNG });
  });

  it('IMPORT_DATA of a file without the game drops its stored picture', async () => {
    await addGame({ image: PNG });
    await okData(
      handleCommand({
        type: 'IMPORT_DATA',
        file: {
          app: 'dillydaily',
          exportVersion: 1,
          exportedAt: 1,
          settings: { dailies: ['wordle'], customGames: [], theme: 'midnight', onboarded: true },
          results: [],
          arcade: { high: 0, plays: 0 },
        },
      }),
    );
    expect(await getImages()).toEqual({});
  });
});

describe('arcade', () => {
  it('RECORD_ARCADE_RUN returns stats and whether it is a new high', async () => {
    expect(await okData(handleCommand({ type: 'RECORD_ARCADE_RUN', score: 50 }))).toEqual({
      arcade: { high: 50, plays: 1 },
      isNew: true,
    });
    expect(await okData(handleCommand({ type: 'RECORD_ARCADE_RUN', score: 10 }))).toEqual({
      arcade: { high: 50, plays: 2 },
      isNew: false,
    });
  });
});

describe('export / import', () => {
  it('EXPORT_DATA includes settings, results with raw text, and arcade', async () => {
    await handleCommand({ type: 'PASTE_SHARE', text: WORDLE });
    await recordArcadeRun(7);
    const { file } = await okData(handleCommand({ type: 'EXPORT_DATA' }));
    expect(file).toMatchObject({
      app: 'dillydaily',
      exportVersion: 1,
      arcade: { high: 7, plays: 1 },
    });
    expect(file.results[0]?.raw).toBe(WORDLE);
    expect(file.settings.dailies).toContain('wordle');
  });

  it('round-trips through IMPORT_DATA without duplicating', async () => {
    await handleCommand({ type: 'PASTE_SHARE', text: WORDLE });
    const { file } = await okData(handleCommand({ type: 'EXPORT_DATA' }));
    expect(await okData(handleCommand({ type: 'IMPORT_DATA', file }))).toEqual({ results: 0 });
    expect(await getResults()).toHaveLength(1);
  });

  const exportFile = (over: Partial<ExportFile> = {}): ExportFile => ({
    app: 'dillydaily',
    exportVersion: 1,
    exportedAt: 1,
    settings: {
      dailies: ['krillion', 'ghost'],
      customGames: [],
      theme: 'ink-paper',
      onboarded: true,
    },
    results: [],
    arcade: { high: 3, plays: 40 },
    ...over,
  });

  it('merges results (stored copy wins), replaces settings, keeps the best arcade', async () => {
    await local.set('results', [result()]);
    await local.set('arcade', { high: 99, plays: 2 });
    const file = exportFile({
      results: [
        result({ id: 'other-id', score: 6 }), // same puzzle: duplicate
        result({ id: 'r2', puzzleId: '1972', dayKey: '2026-01-12' }),
        result({ id: 'r3', puzzleId: '1973', dayKey: '2026-01-13' }),
        result({ id: 'r3', puzzleId: '1974', dayKey: '2026-01-14' }), // same id: duplicate
      ],
    });
    expect(await okData(handleCommand({ type: 'IMPORT_DATA', file }))).toEqual({ results: 2 });
    const results = await getResults();
    expect(results.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(results[0]?.score).toBe(2);
    // Unknown game ids are dropped from the list.
    expect(await getSettings()).toEqual({ ...file.settings, dailies: ['krillion'] });
    expect(await getArcade()).toEqual({ high: 99, plays: 40 });
  });

  it('dedupes a manual check-off against a share for the same game and day', async () => {
    await local.set('results', [result()]);
    const manual = result({ id: 'm', puzzleId: '2026-01-11', source: 'manual' });
    expect(
      await okData(handleCommand({ type: 'IMPORT_DATA', file: exportFile({ results: [manual] }) })),
    ).toEqual({
      results: 0,
    });
  });

  it('drops malformed results and strips unknown keys', async () => {
    const file = { ...exportFile(), results: [{ ...result(), evil: '<script>' }, { id: 'half' }] };
    expect(await okData(handleCommand({ type: 'IMPORT_DATA', file }))).toEqual({ results: 1 });
    expect(await getResults()).toEqual([result()]);
  });

  it('rejects files that are not exports or are too large', async () => {
    for (const file of [null, 'text', { app: 'other' }, { ...exportFile(), exportVersion: 2 }]) {
      expect(await handleCommand({ type: 'IMPORT_DATA', file })).toMatchObject({
        ok: false,
        error: { code: 'invalid-import' },
      });
    }
    const big = exportFile({ results: [result({ raw: 'x'.repeat(LIMITS.importBytes) })] });
    expect(await handleCommand({ type: 'IMPORT_DATA', file: big })).toMatchObject({
      ok: false,
      error: { code: 'invalid-import' },
    });
    expect(await getResults()).toEqual([]);
  });

  it('registers content scripts for games granted before the import', async () => {
    await fake.grant(KRILL);
    fake.scriptsById.clear();
    await handleCommand({ type: 'IMPORT_DATA', file: exportFile() });
    expect(fake.scriptsById.has('dilly-relay')).toBe(true);
  });
});

describe('DELETE_ALL_DATA', () => {
  it('wipes storage, starts a new player id, and gives up every site', async () => {
    await fake.grant([NYT, ...KRILL]);
    await handleCommand({ type: 'PASTE_SHARE', text: KRILLION });
    await handleCommand({ type: 'SET_THEME', theme: 'midnight' });
    const before = await getProfile();

    expect(await handleCommand({ type: 'DELETE_ALL_DATA' })).toEqual({ ok: true, data: {} });
    expect(await getResults()).toEqual([]);
    expect(await sync.get('settings')).toBeUndefined();
    expect((await getProfile()).playerId).not.toBe(before.playerId);
    expect(fake.granted.size).toBe(0);
    expect(fake.scriptsById.size).toBe(0);
    expect(fake.badge.text).toBe('7'); // defaults, none played
  });
});

describe('SYNC_CONTENT_SCRIPTS and errors', () => {
  it('returns the hosts scripts are registered on', async () => {
    await fake.grant(KRILL);
    expect(await okData(handleCommand({ type: 'SYNC_CONTENT_SCRIPTS' }))).toEqual({
      registeredHosts: ['krillion.io', 'www.krillion.io'],
    });
  });

  it('turns unexpected errors into internal, and logs them', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.storage.local.get.mockRejectedValueOnce(new Error('disk on fire'));
    expect(await handleCommand({ type: 'UNDO_TODAY', gameId: 'mini' })).toEqual({
      ok: false,
      error: { code: 'internal', message: 'disk on fire' },
    });
    expect(error.mock.calls[0]?.[0]).toMatch(/^DillyDaily/);
  });
});
