import { localDayKey } from '../lib/dates.js';

export const SCHEMA_VERSION = 1;

export function newId() {
  return crypto.randomUUID();
}

/**
 * Builds a stored Result from a parser result or a manual entry.
 * @param {{ gameId: string, puzzleId?: string, dayKey?: string|null, score?: number|null,
 *   failed?: boolean, display: string }} input  a `Parsed` from parseShare, or a manual entry
 * @param {{ playerId: string, source: 'auto'|'paste'|'manual', now?: Date,
 *   raw?: string|null, percentile?: number|null }} opts  raw = original share text
 * @returns {Result} `createdAt` is epoch ms.
 */
export function makeResult(input, { playerId, source, now = new Date(), raw = null, percentile = null }) {
  const dayKey = input.dayKey ?? localDayKey(now);
  return {
    id: newId(),
    playerId,
    gameId: input.gameId,
    puzzleId: String(input.puzzleId ?? dayKey),
    dayKey,
    score: input.score ?? null,
    failed: Boolean(input.failed),
    display: input.display,
    raw,
    source,
    percentile,
    createdAt: now.getTime(),
    v: SCHEMA_VERSION,
  };
}

/**
 * Upgrades one stored, versioned record (a Result) to SCHEMA_VERSION.
 * v1 is the first version, so there is nothing to convert yet.
 */
export function migrate(state) {
  if (state?.v === SCHEMA_VERSION) return state;
  return { ...state, v: SCHEMA_VERSION };
}
