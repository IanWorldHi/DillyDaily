import { addDays } from '../dates.js';

// Make pasted/copied text predictable: CRLF, odd spaces (no-break, narrow no-break, thin),
// dash variants and emoji variation selectors all differ between platforms.
export function normalize(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[    ]/g, ' ')
    .replace(/[‒-―−]/g, '-')
    .replace(/️/g, '')
    .trim();
}

// An integer that may use a locale thousands separator: 1971, 1,971, 1.971, 1 971.
export const NUM = '(?:\\d{1,3}(?:[,. ]\\d{3})+(?!\\d)|\\d+)';

export function toInt(str) {
  return Number(str.replace(/\D/g, ''));
}

// Day key of puzzle `n`, given that puzzle `epochNum` fell on `epochKey`.
export function dayFromEpoch(epochKey, epochNum, n) {
  return addDays(epochKey, n - epochNum);
}

// 'YYYY-MM-DD', or null when the fields don't form a real calendar date.
export function makeDayKey(y, m, d) {
  const date = new Date(Date.UTC(y, m - 1, d));
  const valid =
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  if (!valid) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// 'Dec 17, 2026' / 'December 17 2026' -> '2026-12-17'
export function monthNameDayKey(text) {
  const m = text.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase()) + 1;
  return month ? makeDayKey(Number(m[3]), month, Number(m[2])) : null;
}

// Guess-count result shared by the 'N/6' games.
export function guessResult(gameId, puzzleId, dayKey, mark, max = 6) {
  const failed = /^x$/i.test(mark);
  return {
    gameId,
    puzzleId,
    dayKey,
    score: failed ? null : Number(mark),
    failed,
    display: `${failed ? 'X' : mark}/${max}`,
  };
}
