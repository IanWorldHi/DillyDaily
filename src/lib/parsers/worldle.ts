import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, dayFromEpoch, guessResult, makeDayKey } from './util';

export const gameId = 'worldle';

// '#Worldle #100 1/6 (100%)', newer '#Worldle #1428 (11.11.2026) 3/6 (100%)'.
// X or 😛 (lifesaver used) count as a miss. #1 was 2022-01-22.
const RE = new RegExp(
  `#?\\bWorldle\\s+#(${NUM})\\s*(?:\\((\\d{1,2})\\.(\\d{1,2})\\.(\\d{4})\\))?\\s*([1-6X]|😛)/6`,
  'iu',
);

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, num = '', day, month, year, mark = ''] = m; // num and mark are required by RE
  const n = toInt(num);
  // The in-text date is the puzzle's own date; trust it over the epoch when present.
  const dayKey = year
    ? makeDayKey(Number(year), Number(month), Number(day))
    : dayFromEpoch('2022-01-22', 1, n);
  return guessResult(gameId, String(n), dayKey, mark === '😛' ? 'X' : mark);
}
