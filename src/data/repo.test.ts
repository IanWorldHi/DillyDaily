import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_DAILY_IDS } from '../lib/catalog';
import { __setBackend, createMemoryBackend, local, onChange, sync } from './storage';
import { makeResult } from './schema';
import {
  addCustomGame,
  addDaily,
  addResult,
  allGames,
  clearAll,
  getArcade,
  getProfile,
  getResults,
  getSettings,
  isQuotaError,
  mergeArcade,
  mergeResults,
  moveDaily,
  recordArcadeRun,
  removeDaily,
  removeResult,
  saveSettings,
} from './repo';

const result = (over = {}) => ({
  ...makeResult(
    {
      gameId: 'wordle',
      puzzleId: '1971',
      dayKey: '2026-12-17',
      score: 4,
      failed: false,
      display: '4/6',
    },
    { playerId: 'p1', source: 'auto' },
  ),
  ...over,
});

beforeEach(() => __setBackend(createMemoryBackend()));

describe('settings', () => {
  it('defaults on first read and persists them', async () => {
    const defaults = {
      dailies: DEFAULT_DAILY_IDS,
      customGames: [],
      theme: 'pocket-light',
      onboarded: false,
    };
    expect(await getSettings()).toEqual(defaults);
    expect(await sync.get('settings')).toEqual(defaults);
  });

  it('fills fields missing from settings stored by older versions', async () => {
    await sync.set('settings', { dailies: ['wordle'], customGames: [] });
    expect(await getSettings()).toEqual({
      dailies: ['wordle'],
      customGames: [],
      theme: 'pocket-light',
      onboarded: false,
    });
  });

  it('keeps theme and onboarding when the list changes', async () => {
    await sync.set('settings', {
      dailies: ['wordle', 'mini'],
      customGames: [],
      theme: 'midnight',
      onboarded: true,
    });
    await removeDaily('mini');
    await addCustomGame({ name: 'Mine' });
    expect(await getSettings()).toMatchObject({ theme: 'midnight', onboarded: true });
  });

  it('adds known games once and ignores unknown ids', async () => {
    await addDaily('bandle');
    await addDaily('bandle');
    await addDaily('nope');
    const { dailies } = await getSettings();
    expect(dailies.filter((id) => id === 'bandle')).toHaveLength(1);
    expect(dailies).not.toContain('nope');
  });

  it('removes and moves dailies, clamping at the ends', async () => {
    await removeDaily('connections');
    expect((await getSettings()).dailies).not.toContain('connections');

    const first = DEFAULT_DAILY_IDS[0]!;
    await moveDaily(first, -1);
    expect((await getSettings()).dailies[0]).toBe(first);
    await moveDaily(first, 1);
    expect((await getSettings()).dailies[1]).toBe(first);
    await moveDaily(first, 'up');
    expect((await getSettings()).dailies[0]).toBe(first);
  });
});

describe('custom games', () => {
  it('creates a check game and appends it to the dailies', async () => {
    const game = await addCustomGame({ name: 'Daily Sudoku!', url: 'https://sudoku.example' });
    expect(game.id).toMatch(/^custom-daily-sudoku-[0-9a-f]{6}$/);
    expect(game).toMatchObject({ custom: true, hosts: [], globalAvg: null, short: 'DAIL' });
    expect(game.scoring.kind).toBe('check');

    const settings = await getSettings();
    expect(settings.dailies.at(-1)).toBe(game.id);
    expect(allGames(settings).map((g) => g.id)).toContain(game.id);
  });

  it('uses points scoring when the user says which way is better', async () => {
    const game = await addCustomGame({ name: 'Golf', better: 'lower' });
    expect(game.scoring).toEqual({ kind: 'points', better: 'lower', max: null, failValue: null });
  });

  it('can be moved and is deleted entirely when removed', async () => {
    const game = await addCustomGame({ name: 'Mine' });
    await moveDaily(game.id, -1);
    const { dailies } = await getSettings();
    expect(dailies.at(-2)).toBe(game.id);

    await removeDaily(game.id);
    const after = await getSettings();
    expect(after.dailies).not.toContain(game.id);
    expect(after.customGames).toEqual([]);
  });

  it('rejects a blank name or non-http url', async () => {
    await expect(addCustomGame({ name: '  ' })).rejects.toThrow();
    await expect(addCustomGame({ name: 'x', url: 'javascript:alert(1)' })).rejects.toThrow();
  });
});

describe('results', () => {
  it('dedupes on gameId + puzzleId', async () => {
    const first = result();
    expect(await addResult(first)).toMatchObject({ added: true, duplicate: false });
    const again = await addResult(result({ score: 2 }));
    expect(again).toMatchObject({ added: false, duplicate: true });
    expect(again.result.id).toBe(first.id);
    expect(await getResults()).toHaveLength(1);
  });

  it('dedupes a manual result against any result for that game and day', async () => {
    await addResult(result());
    const manual = result({ source: 'manual', puzzleId: '2026-12-17', score: null });
    expect((await addResult(manual)).duplicate).toBe(true);
    expect((await addResult(result({ gameId: 'mini', source: 'manual' }))).added).toBe(true);
  });

  it('keeps different puzzles of the same game', async () => {
    await addResult(result());
    await addResult(result({ puzzleId: '1972', dayKey: '2026-12-18' }));
    expect(await getResults()).toHaveLength(2);
  });

  it('removes by id', async () => {
    const r = result();
    await addResult(r);
    await removeResult(r.id);
    expect(await getResults()).toEqual([]);
  });

  it('notifies change listeners', async () => {
    const seen: string[] = [];
    const off = onChange((area, key) => seen.push(`${area}:${key}`));
    await addResult(result());
    off();
    await addResult(result({ puzzleId: '2' }));
    expect(seen).toEqual(['local:results']);
  });
});

describe('profile & arcade', () => {
  it('creates the profile once', async () => {
    const a = await getProfile();
    const b = await getProfile();
    expect(a.playerId).toBeTruthy();
    expect(b).toEqual(a);
  });

  it('tracks high score and plays', async () => {
    expect(await getArcade()).toEqual({ high: 0, plays: 0 });
    expect(await recordArcadeRun(10)).toEqual({ high: 10, isNew: true });
    expect(await recordArcadeRun(4)).toEqual({ high: 10, isNew: false });
    expect(await getArcade()).toEqual({ high: 10, plays: 2 });
  });
});

describe('hardening', () => {
  it('reads corrupt storage as defaults instead of throwing', async () => {
    await sync.set('settings', { dailies: 'nope', theme: 'neon', customGames: [{ id: 'x' }] });
    await local.set('results', [result(), { id: 'half' }, null]);
    await local.set('arcade', 'lots');
    await local.set('profile', { playerId: '' });
    expect(await getSettings()).toMatchObject({
      dailies: DEFAULT_DAILY_IDS,
      theme: 'pocket-light',
      customGames: [],
    });
    expect(await getResults()).toHaveLength(1);
    expect(await getArcade()).toEqual({ high: 0, plays: 0 });
    expect((await getProfile()).playerId).not.toBe('');
  });

  it('drops corrupt results on the next write', async () => {
    await local.set('results', [{ id: 'half' }]);
    await addResult(result());
    expect(await local.get('results')).toHaveLength(1);
  });

  it('refuses settings bigger than one sync item, with a quota error', async () => {
    const huge = {
      ...(await getSettings()),
      dailies: Array.from({ length: 900 }, (_, i) => `game-${i}`),
    };
    const err = await saveSettings(huge).catch((e: unknown) => e);
    expect(isQuotaError(err)).toBe(true);
    expect(isQuotaError(new Error('MAX_WRITE_OPERATIONS_PER_HOUR quota exceeded'))).toBe(true);
    expect(isQuotaError(new Error('other'))).toBe(false);
  });

  it('mergeResults adds only new results and keeps stored copies', async () => {
    await addResult(result({ id: 'a' }));
    const added = await mergeResults([
      result({ id: 'b', score: 1 }),
      result({ id: 'c', puzzleId: '1972', dayKey: '2026-12-18' }),
      result({
        id: 'd',
        gameId: 'mini',
        puzzleId: '2026-12-18',
        dayKey: '2026-12-18',
        source: 'manual',
      }),
      result({ id: 'e', gameId: 'mini', puzzleId: 'p9', dayKey: '2026-12-18' }), // same day as manual d
    ]);
    expect(added).toBe(2);
    expect((await getResults()).map((r) => r.id)).toEqual(['a', 'c', 'd']);
  });

  it('mergeArcade keeps the higher of each stat', async () => {
    await recordArcadeRun(10);
    expect(await mergeArcade({ high: 5, plays: 9 })).toEqual({ high: 10, plays: 9 });
  });

  it('clearAll wipes both areas and makes a new player id', async () => {
    const before = await getProfile();
    await addResult(result());
    await clearAll();
    expect(await getResults()).toEqual([]);
    expect(await sync.get('settings')).toBeUndefined();
    expect((await getProfile()).playerId).not.toBe(before.playerId);
  });
});
