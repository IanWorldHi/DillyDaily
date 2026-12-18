// Toolbar badge: how many of today's dailies are still unplayed, with a brief tick on a capture.

import { allGames } from '../data/repo';
import { readResults, readSettings } from '../data/read';
import { localDayKey } from '../lib/dates';

const COLOR = '#2d6a2d';
const FLASH_MS = 2000;

let flashUntil = 0;

/** Ids on the list (known games only) with no result today. */
export async function unplayedToday(now = new Date()): Promise<number> {
  const [settings, results] = await Promise.all([readSettings(), readResults()]);
  const today = localDayKey(now);
  const known = new Set(allGames(settings).map((g) => g.id));
  const done = new Set(results.filter((r) => r.dayKey === today).map((r) => r.gameId));
  return settings.dailies.filter((id) => known.has(id) && !done.has(id)).length;
}

export async function updateBadge(): Promise<void> {
  try {
    const left = await unplayedToday();
    if (Date.now() < flashUntil) return; // the flash's own timer will refresh it
    await chrome.action.setBadgeText({ text: left ? String(left) : '' });
  } catch (err) {
    console.error('DillyDaily: badge update failed', err);
  }
}

export function setBadgeColor(): void {
  chrome.action.setBadgeBackgroundColor({ color: COLOR }).catch(() => undefined);
}

/** Shows a tick for a moment after a new capture, then the count again. */
export function flashCaptured(): void {
  flashUntil = Date.now() + FLASH_MS;
  chrome.action.setBadgeText({ text: '✓' }).catch(() => undefined);
  setTimeout(() => void updateBadge(), FLASH_MS + 50);
}
