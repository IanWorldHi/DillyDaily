import type { DayKey, Parsed } from '../../shared/types';
import { normalize, makeDayKey } from './util';
import { formatClock } from '../format';

export const gameId = 'mini';

// 'I solved the 4/29/2026 New York Times Mini Crossword in 0:31!' (M/D/YYYY, M:SS), or the
// badge link 'mini.html?d=2026-04-29&t=31'. The bonus 'Mystery Mini' ('...in 42 seconds!')
// is not the daily and must not match.
const SENTENCE = /(\d{1,2})\/(\d{1,2})\/(\d{4})[^\n]*?\bMini Crossword in (\d+):(\d{2})\b/i;
const LINK = /mini\.html\?\S*/i;

interface Found {
  dayKey: DayKey;
  seconds: number;
}

function fromSentence(text: string): Found | null {
  const m = text.match(SENTENCE);
  if (!m) return null;
  const dayKey = makeDayKey(Number(m[3]), Number(m[1]), Number(m[2]));
  return dayKey ? { dayKey, seconds: Number(m[4]) * 60 + Number(m[5]) } : null;
}

function fromLink(text: string): Found | null {
  const url = text.match(LINK)?.[0];
  const d = url?.match(/[?&]d=(\d{4})-(\d{2})-(\d{2})\b/);
  const t = url?.match(/[?&]t=(\d+)\b/);
  if (!d || !t) return null;
  const dayKey = makeDayKey(Number(d[1]), Number(d[2]), Number(d[3]));
  return dayKey ? { dayKey, seconds: Number(t[1]) } : null;
}

export function parse(text: string): Parsed | null {
  const normalized = normalize(text);
  if (/\bMystery\b/i.test(normalized)) return null;
  const found = fromSentence(normalized) ?? fromLink(normalized);
  if (!found) return null;
  return {
    gameId,
    puzzleId: found.dayKey,
    dayKey: found.dayKey,
    score: found.seconds,
    failed: false,
    display: formatClock(found.seconds),
  };
}
