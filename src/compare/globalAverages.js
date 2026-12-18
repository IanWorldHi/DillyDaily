// v1 comparison: your average vs. a published global figure (game.globalAvg), plus the
// "better than X% of players" rank some games show on their results page.
// No published figure means we say so; we never invent one.

import { compare, summarize } from '../lib/stats.js';
import { formatClock, formatPoints } from '../lib/format.js';

export const id = 'global';
export const title = 'Everyone';

function formatAverage(game, value) {
  if (value == null) return '—';
  if (game.scoring.kind === 'time') return formatClock(value);
  if (game.scoring.kind === 'points') return formatPoints(value);
  return value.toFixed(2);
}

function averageRow(game, summary) {
  const mine = formatAverage(game, summary.average);
  if (!game.globalAvg) {
    return { label: 'Average', mine, theirs: 'no published average', verdict: null };
  }
  const { value, label } = game.globalAvg;
  const verdict =
    summary.average == null ? null : compare(summary.average, value, game.scoring.better).verdict;
  return { label, mine, theirs: formatAverage(game, value), verdict };
}

function percentileRow(results, todayKey) {
  const latest = results
    .filter((r) => typeof r.percentile === 'number')
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!latest) return null;
  const p = latest.percentile;
  return {
    label: latest.dayKey === todayKey ? "Today's rank" : `Rank on ${latest.dayKey}`,
    mine: `Better than ${p}%`,
    theirs: latest.dayKey === todayKey ? "of today's players" : "of that day's players",
    verdict: p > 50 ? 'better' : p < 50 ? 'worse' : 'even',
  };
}

/**
 * @param {{ game: Game, results: Result[], todayKey: string }} args  results may include other games
 * @returns {Promise<{ title: string, rows: { label, mine, theirs, verdict }[], note: string,
 *   source: string|null }>}  `source` = URL of the published figure, for the UI to link
 */
export async function getComparison({ game, results, todayKey }) {
  const mine = results.filter((r) => r.gameId === game.id);
  const rows = [averageRow(game, summarize(mine, game))];
  const rank = percentileRow(mine, todayKey);
  if (rank) rows.push(rank);

  const note = game.globalAvg
    ? `Global figure from ${new URL(game.globalAvg.source).hostname}.`
    : `No published global average exists for ${game.name}, so there's nothing honest to compare against yet.`;
  return { title: `${game.name} vs. ${title.toLowerCase()}`, rows, note, source: game.globalAvg?.source ?? null };
}
