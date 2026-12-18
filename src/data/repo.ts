// The only module that knows storage keys.
// sync:  settings = { dailies: string[] (ordered game ids), customGames: Game[], theme, onboarded }
// local: results: Result[], profile: { playerId, createdAt }, arcade: { high, plays }
//
// Writes are read-modify-write without a lock. Popup and background could in theory interleave
// two writes and lose one; each update is a single short async step, so in practice they don't.

import type { ArcadeStats, Better, Game, Profile, Result, Settings } from '../shared/types';
import { CATALOG, DEFAULT_DAILY_IDS } from '../lib/catalog';
import { local, sync } from './storage';
import { migrate, newId } from './schema';
import type { StoredResult } from './schema';

const CUSTOM_COLOR = '#8a8f98';

// What each key holds. Only this module writes these keys, so reads are typed by key rather
// than re-validated. Stored settings may predate newer fields, hence Partial.
interface SyncData {
  settings: Partial<Settings>;
}
interface LocalData {
  results: StoredResult[];
  profile: Profile;
  arcade: ArcadeStats;
}

const readSync = <K extends keyof SyncData>(key: K) =>
  sync.get(key) as Promise<SyncData[K] | undefined>;
const readLocal = <K extends keyof LocalData>(key: K) =>
  local.get(key) as Promise<LocalData[K] | undefined>;

export function allGames(settings?: Pick<Settings, 'customGames'> | null): Game[] {
  return [...CATALOG, ...(settings?.customGames ?? [])];
}

// ---- settings ----

export async function getSettings(): Promise<Settings> {
  const stored = await readSync('settings');
  if (stored) {
    return {
      dailies: stored.dailies ?? [],
      customGames: stored.customGames ?? [],
      theme: stored.theme ?? 'pocket-light',
      onboarded: stored.onboarded ?? false,
    };
  }
  // Persist defaults on first read so later catalog changes don't silently alter the list.
  const defaults: Settings = {
    dailies: [...DEFAULT_DAILY_IDS],
    customGames: [],
    theme: 'pocket-light',
    onboarded: false,
  };
  await saveSettings(defaults);
  return defaults;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await sync.set('settings', settings);
}

async function updateSettings(fn: (settings: Settings) => Settings): Promise<Settings> {
  const next = fn(await getSettings());
  await saveSettings(next);
  return next;
}

export function addDaily(id: string): Promise<Settings> {
  return updateSettings((s) => {
    const known = allGames(s).some((g) => g.id === id);
    if (!known || s.dailies.includes(id)) return s;
    return { ...s, dailies: [...s.dailies, id] };
  });
}

/** Removes a game from the list. A custom game is deleted outright (its results are kept). */
export function removeDaily(id: string): Promise<Settings> {
  return updateSettings((s) => ({
    ...s,
    dailies: s.dailies.filter((d) => d !== id),
    customGames: s.customGames.filter((g) => g.id !== id),
  }));
}

/** @param dir  up (-1) moves toward the front of the list */
export function moveDaily(id: string, dir: -1 | 1 | 'up' | 'down'): Promise<Settings> {
  const step = dir === 'up' || dir === -1 ? -1 : 1;
  return updateSettings((s) => {
    const from = s.dailies.indexOf(id);
    const to = from + step;
    const moving = s.dailies[from];
    const swapped = s.dailies[to];
    // Unknown id, or already at that end of the list.
    if (moving === undefined || swapped === undefined) return s;
    const dailies = [...s.dailies];
    dailies[from] = swapped;
    dailies[to] = moving;
    return { ...s, dailies };
  });
}

const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'game';

export interface NewCustomGame {
  name: string;
  url?: string;
  better?: Better;
}

/**
 * Creates a user-made game and adds it to the end of the dailies.
 * Without `better` it is a check-off game (scoring.kind 'check'); with `better` it is a
 * 'points' game scored by hand via markDone(id, { score }).
 * @returns `{ id: 'custom-<slug>-<rand>', custom: true, hosts: [], globalAvg: null, ... }`
 */
export async function addCustomGame({ name, url = '', better }: NewCustomGame): Promise<Game> {
  const cleanName = String(name ?? '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Custom game needs a name');
  const cleanUrl = String(url).trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) throw new Error('URL must start with http(s)://');

  const game: Game = {
    id: `custom-${slugify(cleanName)}-${newId().slice(0, 6)}`,
    name: cleanName,
    short: cleanName.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'GAME',
    url: cleanUrl,
    hosts: [],
    color: CUSTOM_COLOR,
    scoring: better
      ? { kind: 'points', better, max: null, failValue: null }
      : { kind: 'check', better: 'higher', max: null, failValue: null },
    globalAvg: null,
    custom: true,
  };
  await updateSettings((s) => ({
    ...s,
    customGames: [...s.customGames, game],
    dailies: [...s.dailies, game.id],
  }));
  return game;
}

// ---- results ----

export async function getResults(): Promise<Result[]> {
  return ((await readLocal('results')) ?? []).map(migrate);
}

async function updateResults(fn: (results: StoredResult[]) => StoredResult[]): Promise<void> {
  const results = (await readLocal('results')) ?? [];
  const next = fn(results);
  if (next !== results) await local.set('results', next);
}

const isDuplicate = (a: StoredResult, b: StoredResult) =>
  a.gameId === b.gameId &&
  (a.puzzleId === b.puzzleId ||
    ((a.source === 'manual' || b.source === 'manual') && a.dayKey === b.dayKey));

/**
 * `result` is the stored record: the new one, or the existing one when duplicate.
 */
export async function addResult(
  result: Result,
): Promise<{ added: boolean; duplicate: boolean; result: Result }> {
  // Widened with `as` so TS doesn't narrow it to null: it is assigned inside the callback.
  let existing = null as StoredResult | null;
  await updateResults((results) => {
    existing = results.find((r) => isDuplicate(r, result)) ?? null;
    return existing ? results : [...results, result];
  });
  return existing
    ? { added: false, duplicate: true, result: migrate(existing) }
    : { added: true, duplicate: false, result };
}

export function removeResult(id: string): Promise<void> {
  return updateResults((results) => results.filter((r) => r.id !== id));
}

/** Removes every result matching `predicate`; resolves to how many were removed. */
export async function removeResultsWhere(
  predicate: (result: StoredResult) => boolean,
): Promise<number> {
  let removed = 0;
  await updateResults((results) => {
    const kept = results.filter((r) => !predicate(r));
    removed = results.length - kept.length;
    return removed ? kept : results;
  });
  return removed;
}

// ---- profile & arcade ----

// The background creates the profile on install, so popup and worker don't race to make two.
export async function getProfile(): Promise<Profile> {
  const stored = await readLocal('profile');
  if (stored) return stored;
  const profile: Profile = { playerId: newId(), createdAt: Date.now() };
  await local.set('profile', profile);
  return profile;
}

export async function getArcade(): Promise<ArcadeStats> {
  return (await readLocal('arcade')) ?? { high: 0, plays: 0 };
}

export async function recordArcadeRun(score: number): Promise<{ high: number; isNew: boolean }> {
  const arcade = await getArcade();
  const isNew = score > arcade.high;
  const next: ArcadeStats = { high: isNew ? score : arcade.high, plays: arcade.plays + 1 };
  await local.set('arcade', next);
  return { high: next.high, isNew };
}
