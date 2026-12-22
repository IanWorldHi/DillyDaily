// The message protocol between extension contexts.
//
// Trust levels (enforced in src/background, checked again by ./validate.ts):
// - Content scripts run inside third-party pages, so they may send ONLY `ShareCaptured`.
// - Extension pages (popup, options) may send any `Command`.
// - Web pages cannot message the extension at all (no `externally_connectable`).

import type {
  ArcadeStats,
  Better,
  CustomIcon,
  ExportFile,
  Game,
  Result,
  Settings,
  ThemeId,
} from './types';

/** Content script -> background. */
export interface ShareCaptured {
  type: 'SHARE_CAPTURED';
  text: string;
  /** "Better than X% of players" read from the page, when it showed one. */
  percentile: number | null;
}

export type Command =
  | { type: 'PASTE_SHARE'; text: string }
  | { type: 'MARK_DONE'; gameId: string; score?: number }
  | { type: 'UNDO_TODAY'; gameId: string }
  | { type: 'ADD_DAILY'; gameId: string }
  | { type: 'REMOVE_DAILY'; gameId: string }
  | { type: 'MOVE_DAILY'; gameId: string; dir: -1 | 1 }
  | {
      type: 'ADD_CUSTOM_GAME';
      name: string;
      url?: string;
      better?: Better;
      icon?: CustomIcon;
      /** A 96×96 PNG data URL (see isIconImage), stored in chrome.storage.local. */
      image?: string;
    }
  /** Replaces a custom game's icon; image null removes its picture. */
  | { type: 'SET_CUSTOM_ICON'; id: string; icon: CustomIcon; image: string | null }
  | { type: 'SET_THEME'; theme: ThemeId }
  | { type: 'COMPLETE_ONBOARDING' }
  | { type: 'RECORD_ARCADE_RUN'; score: number }
  | { type: 'EXPORT_DATA' }
  | { type: 'IMPORT_DATA'; file: unknown }
  | { type: 'DELETE_ALL_DATA' }
  | { type: 'SYNC_CONTENT_SCRIPTS' };

export type CommandType = Command['type'];

/** What each command resolves to on success. */
export interface CommandData {
  PASTE_SHARE: { result: Result; duplicate: boolean; name: string };
  MARK_DONE: { result: Result; duplicate: boolean };
  UNDO_TODAY: { removed: number };
  ADD_DAILY: { settings: Settings };
  REMOVE_DAILY: { settings: Settings };
  MOVE_DAILY: { settings: Settings };
  ADD_CUSTOM_GAME: { game: Game; settings: Settings };
  SET_CUSTOM_ICON: { settings: Settings; images: Record<string, string> };
  SET_THEME: { settings: Settings };
  COMPLETE_ONBOARDING: { settings: Settings };
  RECORD_ARCADE_RUN: { arcade: ArcadeStats; isNew: boolean };
  EXPORT_DATA: { file: ExportFile };
  IMPORT_DATA: { results: number };
  DELETE_ALL_DATA: Record<string, never>;
  SYNC_CONTENT_SCRIPTS: { registeredHosts: string[] };
}

export type ErrorCode =
  | 'invalid-message'
  | 'forbidden'
  | 'unrecognized'
  | 'host-mismatch'
  | 'unknown-game'
  | 'invalid-input'
  | 'invalid-import'
  | 'quota'
  | 'internal';

export interface CommandError {
  code: ErrorCode;
  message: string;
}

export type Reply<T> = { ok: true; data: T } | { ok: false; error: CommandError };

export type CommandReply<C extends CommandType> = Reply<CommandData[C]>;

/** Background -> content script, in reply to ShareCaptured (drives the on-page toast). */
export type ShareReply = Reply<{ name: string; display: string; duplicate: boolean }>;

/** Limits shared by senders and validators. */
export const LIMITS = {
  shareText: 5000,
  gameName: 40,
  url: 500,
  customGames: 30,
  importBytes: 5_000_000,
  arcadeScore: 10_000_000,
  /** Characters in a custom game's picture (a PNG data URL). */
  iconImage: 40_000,
} as const;
