import type { Better, Game, Result } from '../shared/types';
import { formatClock, formatGuesses, formatHints, formatMistakes, formatPoints } from './format';

const RECENT_COUNT = 7;
const BUCKETS = 5;

// Shown for a missing value (no results yet).
const NONE = '—';

export type Verdict = 'better' | 'worse' | 'even';

export interface DistributionRow {
  label: string;
  count: number;
}

export interface Summary {
  played: number;
  wins: number;
  winRate: number | null;
  best: number | null;
  bestDisplay: string | null;
  average: number | null;
  distribution: DistributionRow[];
  recent: Result[];
}

const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

// Matches the parsers' `display` strings for the same score. Non-integers (averages) get two
// decimals for count-like kinds and are rounded for points/time.
export function formatScore(game: Game, score: number | null | undefined): string {
  if (game.scoring.kind === 'check') return 'done';
  if (score == null) return NONE;
  switch (game.scoring.kind) {
    case 'guesses':
      if (game.scoring.max) return `${trim(score)}/${game.scoring.max}`;
      return Number.isInteger(score) ? formatGuesses(score) : `${trim(score)} guesses`;
    case 'mistakes':
      return Number.isInteger(score) ? formatMistakes(score) : `${trim(score)} mistakes`;
    case 'hints':
      return Number.isInteger(score) ? formatHints(score) : `${trim(score)} hints`;
    case 'time':
      return formatClock(score);
    default:
      return formatPoints(score);
  }
}

const isBetter = (a: number, b: number, better: Better) => (better === 'lower' ? a < b : a > b);

function bestOf(scores: number[], better: Better): number | null {
  return scores.reduce<number | null>(
    (best, s) => (best == null || isBetter(s, best, better) ? s : best),
    null,
  );
}

function averageOf(results: Result[], failValue: number | null): number | null {
  const values = results
    .map((r) => (r.failed ? failValue : r.score))
    .filter((v): v is number => v != null);
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

// Scores of the results that weren't failed, in input order.
function scoresOf(results: Result[]): number[] {
  return results.map((r) => (r.failed ? null : r.score)).filter((s): s is number => s != null);
}

// Guesses (1..max) and mistakes (0..max-1) with a fixed max get one bar per value, plus 'X'
// for fails when the game can be failed.
function discreteDistribution(results: Result[], game: Game, max: number): DistributionRow[] {
  const { kind, failValue } = game.scoring;
  const first = kind === 'mistakes' ? 0 : 1;
  const last = kind === 'mistakes' ? max - 1 : max;
  const rows: DistributionRow[] = [];
  for (let v = first; v <= last; v += 1) {
    rows.push({
      label: String(v),
      count: results.filter((r) => !r.failed && r.score === v).length,
    });
  }
  if (failValue != null) {
    rows.push({ label: 'X', count: results.filter((r) => r.failed).length });
  }
  return rows;
}

// Everything else: equal-width buckets over [min, max] observed, or [0, scoring.max] for points
// with a known max. A narrow range (< 5 apart) gets one bar per integer value instead, so small
// counts like Strands hints don't produce labels such as '0–0'.
function bucketDistribution(results: Result[], game: Game): DistributionRow[] {
  const scores = scoresOf(results);
  if (scores.length === 0) return [];
  const fixedMax = game.scoring.kind === 'points' ? game.scoring.max : null;
  const lo = fixedMax != null ? 0 : Math.min(...scores);
  const hi = fixedMax ?? Math.max(...scores);
  const fmt = (n: number) => formatScore(game, Math.round(n));

  if (hi - lo < BUCKETS) {
    const rows: DistributionRow[] = [];
    for (let v = lo; v <= hi; v += 1) {
      rows.push({ label: fmt(v), count: scores.filter((s) => s === v).length });
    }
    return rows;
  }

  const width = (hi - lo) / BUCKETS;
  const bucketOf = (s: number) => Math.min(BUCKETS - 1, Math.max(0, Math.floor((s - lo) / width)));
  return Array.from({ length: BUCKETS }, (_, i) => ({
    label: `${fmt(lo + i * width)}–${fmt(lo + (i + 1) * width)}`,
    count: scores.filter((s) => bucketOf(s) === i).length,
  }));
}

function distributionOf(results: Result[], game: Game): DistributionRow[] {
  const { kind, max } = game.scoring;
  if (kind === 'check') return [];
  if ((kind === 'guesses' || kind === 'mistakes') && max != null) {
    return discreteDistribution(results, game, max);
  }
  return bucketDistribution(results, game);
}

function newestFirst(a: Result, b: Result): number {
  if (a.dayKey !== b.dayKey) return a.dayKey < b.dayKey ? 1 : -1;
  if (a.createdAt === b.createdAt) return 0;
  return a.createdAt < b.createdAt ? 1 : -1;
}

/**
 * Summary of one game's results.
 * - winRate: 0..1 (null with no results). 'check' games can't be lost, so every play is a win.
 * - best / average: null when there is nothing to measure (no wins, or a 'check' game).
 *   average counts fails as scoring.failValue, or leaves them out when failValue is null.
 * - distribution: always an array of { label, count } in display order, for every kind:
 *   guesses -> '1'..'max' + 'X'; mistakes -> '0'..'max-1' + 'X';
 *   points/time/hints/unbounded guesses -> up to 5 range buckets (see bucketDistribution);
 *   'check' or no scores -> [].
 * - recent: the last 7 results, newest first (by dayKey, then createdAt).
 */
export function summarize(results: Result[], game: Game): Summary {
  const mine = results.filter((r) => r.gameId === game.id);
  const played = mine.length;
  const wins = mine.filter((r) => !r.failed).length;
  const scored = game.scoring.kind !== 'check';
  const best = scored ? bestOf(scoresOf(mine), game.scoring.better) : null;
  return {
    played,
    wins,
    winRate: played ? wins / played : null,
    best,
    bestDisplay: best == null ? null : formatScore(game, best),
    average: scored ? averageOf(mine, game.scoring.failValue) : null,
    distribution: distributionOf(mine, game),
    recent: [...mine].sort(newestFirst).slice(0, RECENT_COUNT),
  };
}

/**
 * How `myValue` stands against `refValue`. delta = mine − ref, rounded to 2 decimals so float
 * averages that print the same compare as 'even'. Missing values give { delta: null, verdict: 'even' }.
 */
export function compare(
  myValue: number | null | undefined,
  refValue: number | null | undefined,
  better: Better,
): { delta: number | null; verdict: Verdict } {
  if (myValue == null || refValue == null) return { delta: null, verdict: 'even' };
  const delta = Math.round((myValue - refValue) * 100) / 100;
  if (delta === 0) return { delta: 0, verdict: 'even' };
  const mineIsBetter = better === 'lower' ? delta < 0 : delta > 0;
  return { delta, verdict: mineIsBetter ? 'better' : 'worse' };
}
