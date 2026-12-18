// Pure helpers shared by the content scripts. Content scripts run inside third-party pages, so
// they import only from src/shared (lint enforces it); the background re-checks everything.

import { LIMITS } from '../shared/messages';

/** `source` tag on window messages from hook-main to relay. */
export const HOOK_SOURCE = 'dilly-hook';

// A cheap prefilter so ordinary copies on these sites aren't sent to the extension at all.
const GAME_WORDS = [
  'wordle',
  'worldle',
  'connections',
  'strands',
  'mini crossword',
  'krillion',
  'timeguessr',
  'geoguessr',
  'framed',
  'costcodle',
  'bandle',
  'globle',
  'tradle',
];

export function looksLikeShare(text: unknown): text is string {
  if (typeof text !== 'string' || !text || text.length > LIMITS.shareText) return false;
  const lower = text.toLowerCase();
  return GAME_WORDS.some((word) => lower.includes(word));
}

/**
 * Krillion shows "Better than X% of today's players" on the page, not in the share text.
 * Read only there, so an unrelated "better than 50%" on another site is never stored.
 * `pageText` is a getter because reading innerText forces layout.
 */
export function readPercentile(hostname: string, pageText: () => string): number | null {
  if (!/(^|\.)krillion\.io$/.test(hostname)) return null;
  const match = /better than\s+(\d{1,3})%/i.exec(pageText());
  const p = match ? Number(match[1]) : NaN;
  return p >= 0 && p <= 100 ? p : null;
}

/** Returns a filter that is true for a text it has already seen within `ms`. */
export function createRepeatFilter(ms: number): (text: string, now: number) => boolean {
  let lastText = '';
  let lastAt = -Infinity;
  return (text, now) => {
    if (text === lastText && now - lastAt < ms) return true;
    lastText = text;
    lastAt = now;
    return false;
  };
}

export interface HookMessage {
  text: string;
  percentile: number | null;
}

/** Validates a window message from hook-main. Page messages are untrusted: anyone can post one. */
export function readHookMessage(data: unknown): HookMessage | null {
  if (typeof data !== 'object' || data === null) return null;
  const { source, type, text, percentile } = data as Record<string, unknown>;
  if (source !== HOOK_SOURCE || type !== 'share') return null;
  if (typeof text !== 'string' || !text || text.length > LIMITS.shareText) return null;
  const validPercentile =
    typeof percentile === 'number' &&
    Number.isFinite(percentile) &&
    percentile >= 0 &&
    percentile <= 100;
  return { text, percentile: validPercentile ? percentile : null };
}
