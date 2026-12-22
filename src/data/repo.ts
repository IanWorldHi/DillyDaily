// The only module that knows storage keys.
// sync:  settings = { dailies: string[] (ordered game ids), customGames: Game[], theme, onboarded }
// local: results: Result[], profile: { playerId, createdAt }, arcade: { high, plays },
//        images: Record<customGameId, PNG data URL>
//
// Writes are read-modify-write, so two must never interleave. Only the background calls this
// module, and it runs every call inside its serial write queue (background/queue.ts); extension
// pages read through ./read.ts. Reads validate what they find, so corrupt storage never throws.

import type {
  ArcadeStats,
  Better,
  CustomIcon,
  Game,
  Profile,
  Result,
  Settings,
} from '../shared/types';
import { toSettings } from '../shared/validate';
import { CATALOG } from '../lib/catalog';
import { local, sync } from './storage';
import { newId } from './schema';
import { defaultSettings, readArcade, readImages, readResults } from './read';

const CUSTOM_COLOR = '#8a8f98';
// chrome.storage.sync.QUOTA_BYTES_PER_ITEM; Chrome counts the key plus the JSON value.
const SYNC_ITEM_BYTES = 8192;

/** True for Chrome's storage quota errors (and our own pre-check, which uses the same wording). */
export function isQuotaError(err: unknown): boolean {
  return err instanceof Error && /QUOTA_BYTES|MAX_WRITE_OPERATIONS|MAX_ITEMS/.test(err.message);
}

export function allGames(settings?: Pick<Settings, 'customGames'> | null): Game[] {
  return [...CATALOG, ...(settings?.customGames ?? [])];
}

// ---- settings ----

export async function getSettings(): Promise<Settings> {
  const stored = await sync.get('settings');
  if (stored !== undefined) return toSettings(stored, defaultSettings());
  // Persist defaults on first read so later catalog changes don't silently alter the list.
  const defaults = defaultSettings();
  await saveSettings(defaults);
  return defaults;
}

/** Throws a quota error (see isQuotaError) when the settings won't fit in one sync item. */
export async function saveSettings(settings: Settings): Promise<void> {
  const bytes = new TextEncoder().encode('settings' + JSON.stringify(settings)).length;
  if (bytes > SYNC_ITEM_BYTES) throw new Error('QUOTA_BYTES_PER_ITEM quota exceeded');
  await sync.set('settings', settings);
}

export async function updateSettings(fn: (settings: Settings) => Settings): Promise<Settings> {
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

/**
 * Removes a game from the list. A custom game is deleted outright, with its picture (its results
 * are kept).
 */
export async function removeDaily(id: string): Promise<Settings> {
  const settings = await updateSettings((s) => ({
    ...s,
    dailies: s.dailies.filter((d) => d !== id),
    customGames: s.customGames.filter((g) => g.id !== id),
  }));
  await deleteImage(id);
  return settings;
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
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24) || 'game';

export interface NewCustomGame {
  name: string;
  url?: string;
  better?: Better;
  icon?: CustomIcon;
}

/**
 * Creates a user-made game and adds it to the end of the dailies.
 * Without `better` it is a check-off game (scoring.kind 'check'); with `better` it is a
 * 'points' game scored by hand via markDone(id, { score }).
 * @returns `{ id: 'custom-<slug>-<rand>', custom: true, hosts: [], globalAvg: null, ... }`
 */
export async function addCustomGame({
  name,
  url = '',
  better,
  icon,
}: NewCustomGame): Promise<Game> {
  const cleanName = String(name ?? '')
    .trim()
    .slice(0, 40);
  if (!cleanName) throw new Error('Custom game needs a name');
  const cleanUrl = String(url).trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl))
    throw new Error('URL must start with http(s)://');

  const game: Game = {
    id: `custom-${slugify(cleanName)}-${newId().slice(0, 6)}`,
    name: cleanName,
    short:
      cleanName
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 4)
        .toUpperCase() || 'GAME',
    url: cleanUrl,
    hosts: [],
    color: CUSTOM_COLOR,
    scoring: better
      ? { kind: 'points', better, max: null, failValue: null }
      : { kind: 'check', better: 'higher', max: null, failValue: null },
    globalAvg: null,
    custom: true,
    ...(icon ? { icon: { glyph: icon.glyph, color: icon.color } } : {}),
  };
  await updateSettings((s) => ({
    ...s,
    customGames: [...s.customGames, game],
    dailies: [...s.dailies, game.id],
  }));
  return game;
}

/** Sets a custom game's icon; resolves to null when no custom game has that id. */
export async function setCustomIcon(id: string, icon: CustomIcon): Promise<Settings | null> {
  let found = false;
  const settings = await updateSettings((s) => {
    found = s.customGames.some((g) => g.id === id);
    if (!found) return s;
    const clean = { glyph: icon.glyph, color: icon.color };
    return {
      ...s,
      customGames: s.customGames.map((g) => (g.id === id ? { ...g, icon: clean } : g)),
    };
  });
  return found ? settings : null;
}

// ---- images (custom games' pictures; local, because the sync item holds only 8 KB) ----

export function getImages(): Promise<Record<string, string>> {
  return readImages();
}

async function updateImages(
  fn: (images: Record<string, string>) => Record<string, string>,
): Promise<Record<string, string>> {
  const images = await getImages();
  const next = fn(images);
  if (next !== images) await local.set('images', next);
  return next;
}

/** `image` must already be validated (isIconImage). */
export function setImage(id: string, image: string): Promise<Record<string, string>> {
  return updateImages((images) => ({ ...images, [id]: image }));
}

export function deleteImage(id: string): Promise<Record<string, string>> {
  return updateImages((images) => {
    if (!Object.hasOwn(images, id)) return images;
    const { [id]: _gone, ...rest } = images;
    return rest;
  });
}

/**
 * After an import: keeps pictures only for `ids` (the custom games now in settings), imported ones
 * replacing stored ones.
 */
export function replaceImagesFor(
  ids: ReadonlySet<string>,
  incoming: Record<string, string>,
): Promise<Record<string, string>> {
  return updateImages((images) => {
    const next: Record<string, string> = {};
    for (const [id, image] of Object.entries({ ...images, ...incoming })) {
      if (ids.has(id)) next[id] = image;
    }
    return next;
  });
}

// ---- results ----

export function getResults(): Promise<Result[]> {
  return readResults();
}

async function updateResults(fn: (results: Result[]) => Result[]): Promise<void> {
  const results = await getResults();
  const next = fn(results);
  if (next !== results) await local.set('results', next);
}

const isDuplicate = (a: Result, b: Result) =>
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
  let existing = null as Result | null;
  await updateResults((results) => {
    existing = results.find((r) => isDuplicate(r, result)) ?? null;
    return existing ? results : [...results, result];
  });
  return existing
    ? { added: false, duplicate: true, result: existing }
    : { added: true, duplicate: false, result };
}

export function removeResult(id: string): Promise<void> {
  return updateResults((results) => results.filter((r) => r.id !== id));
}

/** Removes every result matching `predicate`; resolves to how many were removed. */
export async function removeResultsWhere(predicate: (result: Result) => boolean): Promise<number> {
  let removed = 0;
  await updateResults((results) => {
    const kept = results.filter((r) => !predicate(r));
    removed = results.length - kept.length;
    return removed ? kept : results;
  });
  return removed;
}

/**
 * Adds imported results that aren't already stored (same id, or a duplicate as addResult defines
 * it); the stored copy wins. Indexed because an import can hold thousands of results.
 * @returns how many were added
 */
export async function mergeResults(incoming: Result[]): Promise<number> {
  let added = 0;
  await updateResults((results) => {
    const ids = new Set<string>();
    const puzzles = new Set<string>();
    const days = new Set<string>();
    const manualDays = new Set<string>();
    const index = (r: Result) => {
      ids.add(r.id);
      puzzles.add(`${r.gameId}|${r.puzzleId}`);
      days.add(`${r.gameId}|${r.dayKey}`);
      if (r.source === 'manual') manualDays.add(`${r.gameId}|${r.dayKey}`);
    };
    results.forEach(index);
    const merged = [...results];
    for (const r of incoming) {
      const day = `${r.gameId}|${r.dayKey}`;
      const duplicate =
        ids.has(r.id) ||
        puzzles.has(`${r.gameId}|${r.puzzleId}`) ||
        manualDays.has(day) ||
        (r.source === 'manual' && days.has(day));
      if (duplicate) continue;
      merged.push(r);
      index(r);
    }
    added = merged.length - results.length;
    return added ? merged : results;
  });
  return added;
}

// ---- profile & arcade ----

const isProfile = (v: unknown): v is Profile =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Profile).playerId === 'string' &&
  (v as Profile).playerId.length > 0 &&
  (v as Profile).playerId.length <= 64 &&
  Number.isFinite((v as Profile).createdAt);

// The background creates the profile on install, so there is only ever one.
export async function getProfile(): Promise<Profile> {
  const stored = await local.get('profile');
  if (isProfile(stored)) return { playerId: stored.playerId, createdAt: stored.createdAt };
  const profile: Profile = { playerId: newId(), createdAt: Date.now() };
  await local.set('profile', profile);
  return profile;
}

export function getArcade(): Promise<ArcadeStats> {
  return readArcade();
}

export async function recordArcadeRun(score: number): Promise<{ high: number; isNew: boolean }> {
  const arcade = await getArcade();
  const isNew = score > arcade.high;
  const next: ArcadeStats = { high: isNew ? score : arcade.high, plays: arcade.plays + 1 };
  await local.set('arcade', next);
  return { high: next.high, isNew };
}

/** Keeps the better of the stored and imported arcade stats. */
export async function mergeArcade(other: ArcadeStats): Promise<ArcadeStats> {
  const arcade = await getArcade();
  const next: ArcadeStats = {
    high: Math.max(arcade.high, other.high),
    plays: Math.max(arcade.plays, other.plays),
  };
  await local.set('arcade', next);
  return next;
}

/** Wipes both storage areas and starts a new profile with a fresh player id. */
export async function clearAll(): Promise<Profile> {
  await Promise.all([local.clear(), sync.clear()]);
  return getProfile();
}
