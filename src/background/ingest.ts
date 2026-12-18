// Turns share text or a manual check-off into a stored Result.
// Shares captured on game pages arrive with source 'auto'; the popup paste box sends 'paste'.

import type { Game, Result, ResultSource } from '../shared/types';
import { getCatalogGame } from '../lib/catalog';
import { localDayKey } from '../lib/dates';
import { formatPoints } from '../lib/format';
import { parseShare } from '../lib/parsers/index';
import { makeResult } from '../data/schema';
import { addResult, allGames, getProfile, getSettings, removeResultsWhere } from '../data/repo';

export type Ingested = { ok: true; result: Result; duplicate: boolean };

// Text and percentile may come straight from a web page, so they are checked here.
const cleanPercentile = (p: unknown) =>
  typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 100 ? Math.round(p) : null;

function hostMatches(url: string, game: Game): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && game.hosts.includes(hostname);
  } catch {
    return false;
  }
}

export interface IngestOptions {
  source?: ResultSource;
  /** The page the share came from; it must be https and its host must belong to the parsed game. */
  url?: string;
  percentile?: unknown;
  now?: Date;
}

/**
 * Results are stored even for games not in the user's dailies, so stats exist if they add it later.
 */
export async function ingestShare(
  text: unknown,
  { source = 'paste', url, percentile = null, now = new Date() }: IngestOptions = {},
): Promise<Ingested | { ok: false; reason: 'unrecognized' | 'host-mismatch' }> {
  if (typeof text !== 'string') return { ok: false, reason: 'unrecognized' };
  const parsed = parseShare(text);
  const game = parsed && getCatalogGame(parsed.gameId);
  if (!parsed || !game) return { ok: false, reason: 'unrecognized' };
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
 */
export async function markDone(
  gameId: string,
  { now = new Date(), score = null }: { now?: Date; score?: number | null } = {},
): Promise<Ingested | { ok: false; reason: 'unknown-game' }> {
  const settings = await getSettings();
  if (!allGames(settings).some((g) => g.id === gameId))
    return { ok: false, reason: 'unknown-game' };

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
export async function undoToday(
  gameId: string,
  { now = new Date() }: { now?: Date } = {},
): Promise<{ ok: true; removed: number }> {
  const today = localDayKey(now);
  const removed = await removeResultsWhere((r) => r.gameId === gameId && r.dayKey === today);
  return { ok: true, removed };
}
