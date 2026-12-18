import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setBackend, createMemoryBackend } from '../data/storage';
import { addCustomGame, getResults, getSettings } from '../data/repo';
import { ingestShare, markDone, undoToday } from './ingest';

// Parsers are tested on their own; here we only need a predictable parseShare.
vi.mock('../lib/parsers/index', () => ({
  parseShare: (text: string) => {
    if (text.startsWith('Wordle 1,971')) {
      return {
        gameId: 'wordle',
        puzzleId: '1971',
        dayKey: '2026-12-15',
        score: 4,
        failed: false,
        display: '4/6',
      };
    }
    if (text.startsWith('Bandle')) {
      return {
        gameId: 'bandle',
        puzzleId: '1210',
        dayKey: null,
        score: 5,
        failed: false,
        display: '5/6',
      };
    }
    if (text.startsWith('Ghost')) {
      return {
        gameId: 'ghost',
        puzzleId: '1',
        dayKey: null,
        score: 1,
        failed: false,
        display: '1',
      };
    }
    return null;
  },
}));

const WORDLE = 'Wordle 1,971 4/6\n\n🟩🟩🟩🟩🟩';
const now = new Date(2026, 11, 17, 22, 30); // late evening: dayKey must stay local

beforeEach(() => __setBackend(createMemoryBackend()));

describe('ingestShare', () => {
  it('stores a parsed share with its raw text and the puzzle day', async () => {
    const res = await ingestShare(WORDLE, { source: 'paste', now });
    expect(res).toMatchObject({ ok: true, duplicate: false });
    assert(res.ok);
    expect(res.result).toMatchObject({
      gameId: 'wordle',
      puzzleId: '1971',
      dayKey: '2026-12-15',
      score: 4,
      display: '4/6',
      raw: WORDLE,
      source: 'paste',
      percentile: null,
    });
    expect(await getResults()).toHaveLength(1);
  });

  it('uses the local capture day when the parser has no date', async () => {
    const res = await ingestShare('Bandle #1210 5/6', { now });
    assert(res.ok);
    expect(res.result.dayKey).toBe('2026-12-17');
  });

  it('reports duplicates without storing twice', async () => {
    const first = await ingestShare(WORDLE, { now });
    const second = await ingestShare(WORDLE, { now });
    expect(second).toMatchObject({ ok: true, duplicate: true });
    assert(first.ok && second.ok);
    expect(second.result.id).toBe(first.result.id);
    expect(await getResults()).toHaveLength(1);
  });

  it('rejects unparseable text and games outside the catalog', async () => {
    expect(await ingestShare('hello', { now })).toEqual({ ok: false, reason: 'unrecognized' });
    expect(await ingestShare('Ghost 1', { now })).toEqual({ ok: false, reason: 'unrecognized' });
    expect(await ingestShare(null, { now })).toEqual({ ok: false, reason: 'unrecognized' });
  });

  it('checks the page host belongs to the game', async () => {
    const ok = await ingestShare(WORDLE, {
      source: 'auto',
      url: 'https://www.nytimes.com/games/wordle/index.html',
      now,
    });
    expect(ok.ok).toBe(true);
    for (const url of ['https://evil.example/wordle', 'http://www.nytimes.com', 'not a url']) {
      expect(await ingestShare(WORDLE, { source: 'auto', url, now })).toEqual({
        ok: false,
        reason: 'host-mismatch',
      });
    }
  });

  it('keeps a valid percentile and drops junk', async () => {
    const res = await ingestShare(WORDLE, { percentile: 72, now });
    assert(res.ok);
    expect(res.result.percentile).toBe(72);
    const junk = await ingestShare('Bandle #1210 5/6', { percentile: 'lots', now });
    assert(junk.ok);
    expect(junk.result.percentile).toBeNull();
  });

  it('does not add the game to the dailies', async () => {
    await ingestShare('Bandle #1210 5/6', { now });
    expect((await getSettings()).dailies).not.toContain('bandle');
  });
});

describe('markDone / undoToday', () => {
  it('checks off a game once per day and undoes it', async () => {
    const res = await markDone('mini', { now });
    assert(res.ok);
    expect(res.result).toMatchObject({
      gameId: 'mini',
      puzzleId: '2026-12-17',
      dayKey: '2026-12-17',
      score: null,
      failed: false,
      display: '✓',
      source: 'manual',
    });
    expect(await markDone('mini', { now })).toMatchObject({ ok: true, duplicate: true });

    expect(await undoToday('mini', { now })).toEqual({ ok: true, removed: 1 });
    expect(await getResults()).toEqual([]);
  });

  it('records a hand-entered score for custom points games', async () => {
    const game = await addCustomGame({ name: 'Golf', better: 'lower' });
    const res = await markDone(game.id, { now, score: 1234 });
    assert(res.ok);
    expect(res.result).toMatchObject({ score: 1234, display: '1,234' });
  });

  it('rejects unknown games', async () => {
    expect(await markDone('nope', { now })).toEqual({ ok: false, reason: 'unknown-game' });
  });

  it('undo only touches that game on that day', async () => {
    await ingestShare('Bandle #1210 5/6', { now });
    await markDone('mini', { now });
    await undoToday('mini', { now: new Date(2026, 11, 18) });
    expect(await getResults()).toHaveLength(2);
    await undoToday('bandle', { now });
    expect((await getResults()).map((r) => r.gameId)).toEqual(['mini']);
  });
});
