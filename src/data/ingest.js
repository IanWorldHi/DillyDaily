// Turns share text or a manual check-off into a stored Result.
// Used by the background (source 'auto') and the popup paste box (source 'paste').

import { getCatalogGame } from '../lib/catalog.js';
import { localDayKey } from '../lib/dates.js';
import { formatPoints } from '../lib/format.js';
import { parseShare } from '../lib/parsers/index.js';
import { makeResult } from './schema.js';
import { addResult, allGames, getProfile, getSettings, removeResultsWhere } from './repo.js';

const cleanPercentile = (p) =>
  typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 100 ? Math.round(p) : null;

function hostMatches(url, game) {
  try {
    return game.hosts.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Results are stored even for games not in the user's dailies, so stats exist if they add it later.
 * @returns {Promise<{ ok: true, result: Result, duplicate: boolean }
 *   | { ok: false, reason: 'unrecognized'|'host-mismatch' }>}
 */
export async function ingestShare(text, { source = 'paste', url, percentile = null, now = new Date() } = {}) {
  const parsed = typeof text === 'string' ? parseShare(text) : null;
  const game = parsed && getCatalogGame(parsed.gameId);
  if (!game) return { ok: false, reason: 'unrecognized' };
  if (url && !hostMatches(url, game)) return { ok: false, reason: 'host-mismatch' };

  const { playerId } = await getProfile();
  const result = makeResult(
    { ...parsed, dayKey: parsed.dayKey ?? localDayKey(now) },
    { playerId, source, now, raw: text, percentile: cleanPercentile(percentile) },
  );
  const { result: stored, duplicate } = await addResult(result);
  return { ok: true, result: stored, duplicate };
}

/**
 * Checks a game off for today. `score` is only for custom 'points' games scored by hand.
 * @returns {Promise<{ ok: true, result: Result, duplicate: boolean } | { ok: false, reason: 'unknown-game' }>}
 */
export async function markDone(gameId, { now = new Date(), score = null } = {}) {
  const settings = await getSettings();
  if (!allGames(settings).some((g) => g.id === gameId)) return { ok: false, reason: 'unknown-game' };

  const dayKey = localDayKey(now);
  const hasScore = typeof score === 'number' && Number.isFinite(score);
  const { playerId } = await getProfile();
  const result = makeResult(
    {
      gameId,
      puzzleId: dayKey,
      dayKey,
      score: hasScore ? score : null,
      failed: false,
      display: hasScore ? formatPoints(score) : '✓',
    },
    { playerId, source: 'manual', now },
  );
  const { result: stored, duplicate } = await addResult(result);
  return { ok: true, result: stored, duplicate };
}

/** Removes today's result(s) for a game, whatever their source. */
export async function undoToday(gameId, { now = new Date() } = {}) {
  const today = localDayKey(now);
  const removed = await removeResultsWhere((r) => r.gameId === gameId && r.dayKey === today);
  return { ok: true, removed };
}
