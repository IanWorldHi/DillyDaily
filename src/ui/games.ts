// Game lookups for extension pages: the catalog plus the user's custom games.

import type { DayKey, Game, Result, Settings } from '../shared/types';
import { CATALOG } from '../lib/catalog';

export function allGames(settings: Settings): Game[] {
  return [...CATALOG, ...settings.customGames];
}

export function findGame(settings: Settings, id: string): Game | null {
  return allGames(settings).find((g) => g.id === id) ?? null;
}

/** The user's tracked games in their chosen order (unknown ids are skipped). */
export function trackedGames(settings: Settings): Game[] {
  const byId = new Map(allGames(settings).map((g) => [g.id, g]));
  return settings.dailies.map((id) => byId.get(id)).filter((g): g is Game => g !== undefined);
}

/** The newest result for a game on a day, if any. */
export function resultOn(results: Result[], gameId: string, dayKey: DayKey): Result | null {
  let best: Result | null = null;
  for (const r of results) {
    if (r.gameId === gameId && r.dayKey === dayKey && (!best || r.createdAt > best.createdAt))
      best = r;
  }
  return best;
}

export function dayKeysByGame(results: Result[]): Record<string, DayKey[]> {
  const out: Record<string, DayKey[]> = {};
  for (const r of results) (out[r.gameId] ??= []).push(r.dayKey);
  return out;
}

/** Custom games scored with a number ask for the score when marked done. */
export const takesScore = (game: Game) => game.custom === true && game.scoring.kind === 'points';
