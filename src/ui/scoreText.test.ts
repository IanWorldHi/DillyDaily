import { describe, expect, it } from 'vitest';
import { getCatalogGame } from '../lib/catalog';
import type { Result } from '../shared/types';
import { cardNote, cornerScore } from './scoreText';

const base: Result = {
  id: 'r1',
  playerId: 'p',
  gameId: 'wordle',
  puzzleId: '1642',
  dayKey: '2026-12-18',
  score: 3,
  failed: false,
  display: '3/6',
  raw: null,
  source: 'auto',
  percentile: null,
  createdAt: 1,
  v: 1,
};

describe('card text', () => {
  const wordle = getCatalogGame('wordle')!;
  const geo = getCatalogGame('geoguessr')!;

  it('shows guesses out of max, and X for a fail', () => {
    expect(cornerScore(wordle, base)).toBe('3/6');
    expect(cornerScore(wordle, { ...base, failed: true, score: null })).toBe('X/6');
  });

  it('compacts big point totals', () => {
    expect(cornerScore(geo, { ...base, gameId: 'geoguessr', score: 23_456 })).toBe('23.5k');
    expect(cornerScore(geo, { ...base, gameId: 'geoguessr', score: 455 })).toBe('455');
  });

  it('prefers rank, then puzzle number', () => {
    expect(cardNote({ ...base, percentile: 72 })).toBe('Top 28%');
    expect(cardNote(base)).toBe('#1,642');
    expect(cardNote({ ...base, puzzleId: '2026-12-18', source: 'manual' })).toBe('Done');
  });
});
