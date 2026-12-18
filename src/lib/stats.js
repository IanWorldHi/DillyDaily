import { formatClock, formatGuesses, formatHints, formatMistakes, formatPoints } from './format.js';

const RECENT_COUNT = 7;
const BUCKETS = 5;

// Shown for a missing value (no results yet).
const NONE = '—';

const trim = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

// Matches the parsers' `display` strings for the same score. Non-integers (averages) get two
// decimals for count-like kinds and are rounded for points/time.
export function formatScore(game, score) {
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

const isBetter = (a, b, better) => (better === 'lower' ? a < b : a > b);

function bestOf(scores, better) {
  return scores.reduce((best, s) => (best == null || isBetter(s, best, better) ? s : best), null);
}

function averageOf(results, failValue) {
  const values = results
    .map((r) => (r.failed ? failValue : r.score))
    .filter((v) => v != null);
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

// Guesses (1..max) and mistakes (0..max-1) with a fixed max get one bar per value, plus 'X'
// for fails when the game can be failed.
function discreteDistribution(results, scoring) {
  const first = scoring.kind === 'mistakes' ? 0 : 1;
  const last = scoring.kind === 'mistakes' ? scoring.max - 1 : scoring.max;
  const rows = [];
  for (let v = first; v <= last; v += 1) {
    rows.push({ label: String(v), count: results.filter((r) => !r.failed && r.score === v).length });
  }
  if (scoring.failValue != null) {
    rows.push({ label: 'X', count: results.filter((r) => r.failed).length });
  }
  return rows;
}

// Everything else: equal-width buckets over [min, max] observed, or [0, scoring.max] for points
// with a known max. A narrow range (< 5 apart) gets one bar per integer value instead, so small
// counts like Strands hints don't produce labels such as '0–0'.
function bucketDistribution(results, game) {
  const scores = results.filter((r) => !r.failed && r.score != null).map((r) => r.score);
  if (scores.length === 0) return [];
  const fixed = game.scoring.kind === 'points' && game.scoring.max != null;
  const lo = fixed ? 0 : Math.min(...scores);
  const hi = fixed ? game.scoring.max : Math.max(...scores);
  const fmt = (n) => formatScore(game, Math.round(n));

  if (hi - lo < BUCKETS) {
    const rows = [];
    for (let v = lo; v <= hi; v += 1) {
      rows.push({ label: fmt(v), count: scores.filter((s) => s === v).length });
    }
    return rows;
  }

  const width = (hi - lo) / BUCKETS;
  const rows = Array.from({ length: BUCKETS }, (_, i) => ({
    label: `${fmt(lo + i * width)}–${fmt(lo + (i + 1) * width)}`,
    count: 0,
  }));
  for (const s of scores) {
    const i = Math.min(BUCKETS - 1, Math.max(0, Math.floor((s - lo) / width)));
    rows[i].count += 1;
  }
  return rows;
}

function distributionOf(results, game) {
  const { kind, max } = game.scoring;
  if (kind === 'check') return [];
  if ((kind === 'guesses' || kind === 'mistakes') && max != null) {
    return discreteDistribution(results, game.scoring);
  }
  return bucketDistribution(results, game);
}

function newestFirst(a, b) {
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
export function summarize(results, game) {
  const mine = results.filter((r) => r.gameId === game.id);
  const played = mine.length;
  const wins = mine.filter((r) => !r.failed).length;
  const scored = game.scoring.kind !== 'check';
  const best = scored
    ? bestOf(mine.filter((r) => !r.failed && r.score != null).map((r) => r.score), game.scoring.better)
    : null;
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
export function compare(myValue, refValue, better) {
  if (myValue == null || refValue == null) return { delta: null, verdict: 'even' };
  const delta = Math.round((myValue - refValue) * 100) / 100;
  if (delta === 0) return { delta: 0, verdict: 'even' };
  const mineIsBetter = better === 'lower' ? delta < 0 : delta > 0;
  return { delta, verdict: mineIsBetter ? 'better' : 'worse' };
}
