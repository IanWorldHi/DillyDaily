import { NUM, normalize, toInt, dayFromEpoch, guessResult } from './util.js';

export const gameId = 'wordle';

// 'Wordle 1,971 4/6*' — '*' = hard mode, X = fail. #0 was 2021-06-19.
const RE = new RegExp(`\\bWordle\\s+#?(${NUM})\\s+([1-6X])/6(\\*)?`, 'i');

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = toInt(m[1]);
  const result = guessResult(gameId, String(n), dayFromEpoch('2021-06-19', 0, n), m[2]);
  if (m[3]) result.hard = true;
  return result;
}
