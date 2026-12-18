import { NUM, normalize, toInt, dayFromEpoch, guessResult, makeDayKey } from './util.js';

export const gameId = 'worldle';

// '#Worldle #100 1/6 (100%)', newer '#Worldle #1428 (11.11.2026) 3/6 (100%)'.
// X or 😛 (lifesaver used) count as a miss. #1 was 2022-01-22.
const RE = new RegExp(
  `#?\\bWorldle\\s+#(${NUM})\\s*(?:\\((\\d{1,2})\\.(\\d{1,2})\\.(\\d{4})\\))?\\s*([1-6X]|😛)/6`,
  'iu',
);

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = toInt(m[1]);
  // The in-text date is the puzzle's own date; trust it over the epoch when present.
  const dayKey = m[4]
    ? makeDayKey(Number(m[4]), Number(m[3]), Number(m[2]))
    : dayFromEpoch('2022-01-22', 1, n);
  return guessResult(gameId, String(n), dayKey, m[5] === '😛' ? 'X' : m[5]);
}
