// Read-only view of stored data for extension pages. Never writes (the background is the single
// writer), and validates everything it reads, so corrupt or outdated storage can't crash the UI.

import type { ArcadeStats, Result, Settings } from '../shared/types';
import { toArcade, toImages, toResult, toSettings } from '../shared/validate';
import { DEFAULT_DAILY_IDS } from '../lib/catalog';
import { local, onChange, sync } from './storage';
import { migrate } from './schema';

export function defaultSettings(): Settings {
  return {
    dailies: [...DEFAULT_DAILY_IDS],
    customGames: [],
    theme: 'pocket-light',
    onboarded: false,
  };
}

export interface Snapshot {
  settings: Settings;
  results: Result[];
  arcade: ArcadeStats;
  /** Custom games' pictures by game id (PNG data URLs, validated). */
  images: Record<string, string>;
}

/** Keys whose changes should refresh a Snapshot. */
export const WATCHED_KEYS = ['settings', 'results', 'arcade', 'images'] as const;

export async function readSettings(): Promise<Settings> {
  return toSettings(await sync.get('settings'), defaultSettings());
}

export async function readResults(): Promise<Result[]> {
  const raw = await local.get('results');
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r: unknown) =>
      r && typeof r === 'object' ? toResult(migrate(r as Parameters<typeof migrate>[0])) : null,
    )
    .filter((r): r is Result => r !== null);
}

export async function readArcade(): Promise<ArcadeStats> {
  return toArcade(await local.get('arcade'));
}

/** Custom games' pictures, in chrome.storage.local (too big for the sync item). */
export async function readImages(): Promise<Record<string, string>> {
  return toImages(await local.get('images'));
}

export async function readSnapshot(): Promise<Snapshot> {
  const [settings, results, arcade, images] = await Promise.all([
    readSettings(),
    readResults(),
    readArcade(),
    readImages(),
  ]);
  return { settings, results, arcade, images };
}

/** Calls `cb` whenever a watched key changes. Returns an unsubscribe function. */
export function subscribe(cb: () => void): () => void {
  return onChange((_area, key) => {
    if ((WATCHED_KEYS as readonly string[]).includes(key)) cb();
  });
}
