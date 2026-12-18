// Runtime checks for anything that crosses a trust boundary: messages from content scripts or
// extension pages, values read back from storage (could be old or corrupt), and import files.
// Hand-written on purpose: no dependency, and each rule is visible in review.

import { LIMITS, type Command, type ShareCaptured } from './messages';
import {
  THEMES,
  type ArcadeStats,
  type Better,
  type ExportFile,
  type Game,
  type Result,
  type ResultSource,
  type Scoring,
  type ScoringKind,
  type Settings,
  type ThemeId,
} from './types';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = Infinity): v is string => typeof v === 'string' && v.length <= max;
const isNonEmptyStr = (v: unknown, max = Infinity): v is string => isStr(v, max) && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown): v is number | null => v === null || isNum(v);
const isStrOrNull = (v: unknown, max = Infinity): v is string | null => v === null || isStr(v, max);
const oneOf = <T extends string>(v: unknown, options: readonly T[]): v is T =>
  typeof v === 'string' && (options as readonly string[]).includes(v);

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const GAME_ID = /^[a-z0-9-]{1,64}$/;
const SCORING_KINDS: readonly ScoringKind[] = [
  'guesses',
  'points',
  'time',
  'mistakes',
  'hints',
  'check',
];
const BETTER: readonly Better[] = ['lower', 'higher'];
const SOURCES: readonly ResultSource[] = ['auto', 'paste', 'manual'];

export const isDayKey = (v: unknown): v is string => typeof v === 'string' && DAY_KEY.test(v);
export const isGameId = (v: unknown): v is string => typeof v === 'string' && GAME_ID.test(v);
export const isTheme = (v: unknown): v is ThemeId => oneOf(v, THEMES);

/** Only http(s) URLs may become links: blocks javascript:, data:, file: and friends. */
export function isHttpUrl(v: unknown): v is string {
  if (!isNonEmptyStr(v, LIMITS.url)) return false;
  try {
    const { protocol } = new URL(v);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

export const isPercentile = (v: unknown): v is number => isNum(v) && v >= 0 && v <= 100;

// ---- messages ----

export function isShareCaptured(msg: unknown): msg is ShareCaptured {
  return (
    isObj(msg) &&
    msg.type === 'SHARE_CAPTURED' &&
    isNonEmptyStr(msg.text, LIMITS.shareText) &&
    (msg.percentile === null || isPercentile(msg.percentile))
  );
}

/** Returns the command if `msg` is a well-formed Command, else null. Never trusts extra fields. */
export function parseCommand(msg: unknown): Command | null {
  if (!isObj(msg) || typeof msg.type !== 'string') return null;
  switch (msg.type) {
    case 'PASTE_SHARE':
      return isNonEmptyStr(msg.text, LIMITS.shareText) ? { type: msg.type, text: msg.text } : null;
    case 'MARK_DONE':
      if (!isGameId(msg.gameId)) return null;
      if (msg.score === undefined) return { type: msg.type, gameId: msg.gameId };
      return isNum(msg.score) && Math.abs(msg.score) <= 1e9
        ? { type: msg.type, gameId: msg.gameId, score: msg.score }
        : null;
    case 'UNDO_TODAY':
    case 'ADD_DAILY':
    case 'REMOVE_DAILY':
      return isGameId(msg.gameId) ? { type: msg.type, gameId: msg.gameId } : null;
    case 'MOVE_DAILY':
      return isGameId(msg.gameId) && (msg.dir === -1 || msg.dir === 1)
        ? { type: msg.type, gameId: msg.gameId, dir: msg.dir }
        : null;
    case 'ADD_CUSTOM_GAME': {
      const name = typeof msg.name === 'string' ? msg.name.trim() : '';
      if (!name || name.length > LIMITS.gameName) return null;
      if (msg.url !== undefined && msg.url !== '' && !isHttpUrl(msg.url)) return null;
      if (msg.better !== undefined && !oneOf(msg.better, BETTER)) return null;
      return {
        type: msg.type,
        name,
        ...(isHttpUrl(msg.url) ? { url: msg.url } : {}),
        ...(msg.better !== undefined ? { better: msg.better } : {}),
      };
    }
    case 'SET_THEME':
      return isTheme(msg.theme) ? { type: msg.type, theme: msg.theme } : null;
    case 'RECORD_ARCADE_RUN':
      return isNum(msg.score) &&
        Number.isInteger(msg.score) &&
        msg.score >= 0 &&
        msg.score <= LIMITS.arcadeScore
        ? { type: msg.type, score: msg.score }
        : null;
    case 'IMPORT_DATA':
      return 'file' in msg ? { type: msg.type, file: msg.file } : null;
    case 'COMPLETE_ONBOARDING':
    case 'EXPORT_DATA':
    case 'DELETE_ALL_DATA':
    case 'SYNC_CONTENT_SCRIPTS':
      return { type: msg.type };
    default:
      return null;
  }
}

// ---- stored data ----

function toScoring(v: unknown): Scoring | null {
  if (!isObj(v) || !oneOf(v.kind, SCORING_KINDS) || !oneOf(v.better, BETTER)) return null;
  if (!isNumOrNull(v.max) || !isNumOrNull(v.failValue)) return null;
  return { kind: v.kind, better: v.better, max: v.max, failValue: v.failValue };
}

/** A user-made game as stored in settings. Catalog games never come through here. */
export function toCustomGame(v: unknown): Game | null {
  if (!isObj(v) || !isGameId(v.id) || !v.id.startsWith('custom-')) return null;
  if (!isNonEmptyStr(v.name, LIMITS.gameName) || !isStr(v.short, 8) || !isStr(v.color, 32))
    return null;
  if (!(v.url === '' || isHttpUrl(v.url))) return null;
  const scoring = toScoring(v.scoring);
  if (!scoring) return null;
  return {
    id: v.id,
    name: v.name,
    short: v.short,
    url: v.url,
    hosts: [],
    color: v.color,
    scoring,
    globalAvg: null,
    custom: true,
  };
}

/** Accepts stored or imported settings; drops anything malformed and fills defaults. */
export function toSettings(v: unknown, defaults: Settings): Settings {
  if (!isObj(v)) return defaults;
  const customGames = Array.isArray(v.customGames)
    ? v.customGames
        .map(toCustomGame)
        .filter((g): g is Game => g !== null)
        .slice(0, LIMITS.customGames)
    : [];
  const dailies = Array.isArray(v.dailies)
    ? [...new Set(v.dailies.filter(isGameId))]
    : defaults.dailies;
  return {
    dailies,
    customGames,
    theme: isTheme(v.theme) ? v.theme : defaults.theme,
    onboarded: typeof v.onboarded === 'boolean' ? v.onboarded : defaults.onboarded,
  };
}

/** A stored result, or null if it's not one. Does not migrate: run schema.migrate first. */
export function toResult(v: unknown): Result | null {
  if (
    !isObj(v) ||
    !isNonEmptyStr(v.id, 64) ||
    !isNonEmptyStr(v.playerId, 64) ||
    !isGameId(v.gameId) ||
    !isNonEmptyStr(v.puzzleId, 64) ||
    !isDayKey(v.dayKey) ||
    !isNumOrNull(v.score) ||
    typeof v.failed !== 'boolean' ||
    !isStr(v.display, 64) ||
    !isStrOrNull(v.raw, LIMITS.shareText) ||
    !oneOf(v.source, SOURCES) ||
    !(v.percentile === null || isPercentile(v.percentile)) ||
    !isNum(v.createdAt) ||
    !isNum(v.v)
  ) {
    return null;
  }
  // Rebuilt field by field so unknown keys from storage or an import file never ride along.
  return {
    id: v.id,
    playerId: v.playerId,
    gameId: v.gameId,
    puzzleId: v.puzzleId,
    dayKey: v.dayKey,
    score: v.score,
    failed: v.failed,
    display: v.display,
    raw: v.raw,
    source: v.source,
    percentile: v.percentile,
    createdAt: v.createdAt,
    v: v.v,
  };
}

export function toArcade(v: unknown): ArcadeStats {
  if (!isObj(v)) return { high: 0, plays: 0 };
  const clean = (n: unknown) => (isNum(n) && n >= 0 && n <= LIMITS.arcadeScore ? Math.floor(n) : 0);
  return { high: clean(v.high), plays: clean(v.plays) };
}

/**
 * Validates an import file. Unknown keys are ignored, malformed results are dropped (and counted),
 * but a file that isn't a DillyDaily export at all is rejected outright.
 */
export function toExportFile(
  v: unknown,
  defaults: Settings,
): { file: ExportFile; dropped: number } | null {
  if (!isObj(v) || v.app !== 'dillydaily' || v.exportVersion !== 1 || !Array.isArray(v.results)) {
    return null;
  }
  const results = v.results.map(toResult);
  const kept = results.filter((r): r is Result => r !== null);
  return {
    file: {
      app: 'dillydaily',
      exportVersion: 1,
      exportedAt: isNum(v.exportedAt) ? v.exportedAt : Date.now(),
      settings: toSettings(v.settings, defaults),
      results: kept,
      arcade: toArcade(v.arcade),
    },
    dropped: results.length - kept.length,
  };
}
