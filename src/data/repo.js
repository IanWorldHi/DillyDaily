// The only module that knows storage keys.
// sync:  settings = { dailies: string[] (ordered game ids), customGames: Game[] }
// local: results: Result[], profile: { playerId, createdAt }, arcade: { high, plays }
//
// Writes are read-modify-write without a lock. Popup and background could in theory interleave
// two writes and lose one; each update is a single short async step, so in practice they don't.

import { CATALOG, DEFAULT_DAILY_IDS } from '../lib/catalog.js';
import { local, sync } from './storage.js';
import { migrate, newId } from './schema.js';

const CUSTOM_COLOR = '#8a8f98';

export function allGames(settings) {
  return [...CATALOG, ...(settings?.customGames ?? [])];
}

// ---- settings ----

export async function getSettings() {
  const stored = await sync.get('settings');
  if (stored) return { dailies: stored.dailies ?? [], customGames: stored.customGames ?? [] };
  // Persist defaults on first read so later catalog changes don't silently alter the list.
  const defaults = { dailies: [...DEFAULT_DAILY_IDS], customGames: [] };
  await saveSettings(defaults);
  return defaults;
}

export async function saveSettings(settings) {
  await sync.set('settings', settings);
}

async function updateSettings(fn) {
  const next = fn(await getSettings());
  await saveSettings(next);
  return next;
}

export function addDaily(id) {
  return updateSettings((s) => {
    const known = allGames(s).some((g) => g.id === id);
    if (!known || s.dailies.includes(id)) return s;
    return { ...s, dailies: [...s.dailies, id] };
  });
}

/** Removes a game from the list. A custom game is deleted outright (its results are kept). */
export function removeDaily(id) {
  return updateSettings((s) => ({
    dailies: s.dailies.filter((d) => d !== id),
    customGames: s.customGames.filter((g) => g.id !== id),
  }));
}

/** @param {-1|1|'up'|'down'} dir  up (-1) moves toward the front of the list */
export function moveDaily(id, dir) {
  const step = dir === 'up' || dir < 0 ? -1 : 1;
  return updateSettings((s) => {
    const from = s.dailies.indexOf(id);
    const to = from + step;
    if (from === -1 || to < 0 || to >= s.dailies.length) return s;
    const dailies = [...s.dailies];
    [dailies[from], dailies[to]] = [dailies[to], dailies[from]];
    return { ...s, dailies };
  });
}

const slugify = (name) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'game';

/**
 * Creates a user-made game and adds it to the end of the dailies.
 * Without `better` it is a check-off game (scoring.kind 'check'); with `better` it is a
 * 'points' game scored by hand via markDone(id, { score }).
 * @param {{ name: string, url?: string, better?: 'lower'|'higher' }} input
 * @returns {Promise<Game>} `{ id: 'custom-<slug>-<rand>', custom: true, hosts: [], globalAvg: null, ... }`
 */
export async function addCustomGame({ name, url = '', better } = {}) {
  const cleanName = String(name ?? '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Custom game needs a name');
  const cleanUrl = String(url).trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) throw new Error('URL must start with http(s)://');

  const game = {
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
    customGames: [...s.customGames, game],
    dailies: [...s.dailies, game.id],
  }));
  return game;
}

// ---- results ----

export async function getResults() {
  return ((await local.get('results')) ?? []).map(migrate);
}

async function updateResults(fn) {
  const results = (await local.get('results')) ?? [];
  const next = fn(results);
  if (next !== results) await local.set('results', next);
}

const isDuplicate = (a, b) =>
  a.gameId === b.gameId &&
  (a.puzzleId === b.puzzleId ||
    ((a.source === 'manual' || b.source === 'manual') && a.dayKey === b.dayKey));

/**
 * @returns {Promise<{ added: boolean, duplicate: boolean, result: Result }>}
 *   `result` is the stored record: the new one, or the existing one when duplicate.
 */
export async function addResult(result) {
  let existing = null;
  await updateResults((results) => {
    existing = results.find((r) => isDuplicate(r, result)) ?? null;
    return existing ? results : [...results, result];
  });
  return existing
    ? { added: false, duplicate: true, result: migrate(existing) }
    : { added: true, duplicate: false, result };
}

export function removeResult(id) {
  return updateResults((results) => results.filter((r) => r.id !== id));
}

/** Removes every result matching `predicate`; resolves to how many were removed. */
export async function removeResultsWhere(predicate) {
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
export async function getProfile() {
  const stored = await local.get('profile');
  if (stored) return stored;
  const profile = { playerId: newId(), createdAt: Date.now() };
  await local.set('profile', profile);
  return profile;
}

export async function getArcade() {
  return (await local.get('arcade')) ?? { high: 0, plays: 0 };
}

export async function recordArcadeRun(score) {
  const arcade = await getArcade();
  const isNew = score > arcade.high;
  const next = { high: isNew ? score : arcade.high, plays: arcade.plays + 1 };
  await local.set('arcade', next);
  return { high: next.high, isNew };
}
