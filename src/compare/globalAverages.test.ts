import { describe, expect, it } from 'vitest';
import { getCatalogGame } from '../lib/catalog';
import { getComparison, getProvider, PROVIDERS } from './provider';
import type { Result } from '../shared/types';

const wordle = getCatalogGame('wordle')!;
const krillion = getCatalogGame('krillion')!;
const r = (gameId: string, score: number, dayKey: string, extra: Partial<Result> = {}): Result => ({
  id: `${gameId}-${dayKey}`,
  playerId: 'p1',
  gameId,
  puzzleId: dayKey,
  dayKey,
  score,
  failed: false,
  display: '',
  raw: null,
  source: 'auto',
  percentile: null,
  createdAt: Date.parse(dayKey),
  v: 1,
  ...extra,
});

describe('global provider', () => {
  it('is the default provider', () => {
    expect(getProvider()).toBe(PROVIDERS.global);
    expect(getProvider('missing')).toBe(PROVIDERS.global);
  });

  it('compares your average to a published figure and links the source', async () => {
    const results = [
      r('wordle', 3, '2026-12-16'),
      r('wordle', 4, '2026-12-17'),
      r('krillion', 500, '2026-12-17'),
    ];
    const cmp = await getComparison({ game: wordle, results, todayKey: '2026-12-17' });
    expect(cmp.rows).toEqual([
      { label: 'avg guesses', mine: '3.50', theirs: '3.97', verdict: 'better' },
    ]);
    expect(cmp.source).toBe(wordle.globalAvg!.source);
    expect(cmp.note).toContain('techradar.com');
  });

  it('says honestly when there is no published average', async () => {
    const cmp = await getComparison({
      game: krillion,
      results: [r('krillion', 512, '2026-12-17')],
      todayKey: '2026-12-17',
    });
    expect(cmp.rows[0]).toEqual({
      label: 'Average',
      mine: '512',
      theirs: 'no published average',
      verdict: null,
    });
    expect(cmp.source).toBeNull();
  });

  it('shows the latest captured percentile', async () => {
    const results = [
      r('krillion', 400, '2026-12-16', { percentile: 30 }),
      r('krillion', 600, '2026-12-17', { percentile: 72 }),
    ];
    const today = await getComparison({ game: krillion, results, todayKey: '2026-12-17' });
    expect(today.rows[1]).toEqual({
      label: "Today's rank",
      mine: 'Better than 72%',
      theirs: "of today's players",
      verdict: 'better',
    });

    const later = await getComparison({ game: krillion, results, todayKey: '2026-12-18' });
    expect(later.rows[1]?.label).toBe('Rank on 2026-12-17');
  });

  it('handles no results', async () => {
    const cmp = await getComparison({ game: wordle, results: [], todayKey: '2026-12-17' });
    expect(cmp.rows).toEqual([{ label: 'avg guesses', mine: '—', theirs: '3.97', verdict: null }]);
  });
});
