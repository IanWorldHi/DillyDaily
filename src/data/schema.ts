import type { DayKey, Result, ResultSource } from '../shared/types';
import { localDayKey } from '../lib/dates';

export const SCHEMA_VERSION = 1;

/** A Result as stored by any schema version; migrate() brings it up to date. */
export type StoredResult = Omit<Result, 'v'> & { v?: number };

/** A `Parsed` from parseShare, or a manual entry. */
export interface ResultInput {
  gameId: string;
  puzzleId?: string;
  dayKey?: DayKey | null;
  score?: number | null;
  failed?: boolean;
  display: string;
}

export interface ResultOptions {
  playerId: string;
  source: ResultSource;
  now?: Date;
  /** The original share text. */
  raw?: string | null;
  percentile?: number | null;
}

export function newId(): string {
  return crypto.randomUUID();
}

/**
 * Builds a stored Result from a parser result or a manual entry. `createdAt` is epoch ms.
 */
export function makeResult(
  input: ResultInput,
  { playerId, source, now = new Date(), raw = null, percentile = null }: ResultOptions,
): Result {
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

const isCurrent = (state: StoredResult): state is Result => state.v === SCHEMA_VERSION;

/**
 * Upgrades one stored, versioned record (a Result) to SCHEMA_VERSION.
 * v1 is the first version, so there is nothing to convert yet.
 */
export function migrate(state: StoredResult): Result {
  if (isCurrent(state)) return state;
  return { ...state, v: SCHEMA_VERSION };
}
