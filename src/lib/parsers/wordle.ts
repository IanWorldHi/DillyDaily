import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, dayFromEpoch, guessResult } from './util';

export const gameId = 'wordle';

// 'Wordle 1,971 4/6*' — '*' = hard mode, X = fail. #0 was 2021-06-19.
const RE = new RegExp(`\\bWordle\\s+#?(${NUM})\\s+([1-6X])/6(\\*)?`, 'i');

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, num = '', mark = '', hard] = m; // num and mark are required by RE
  const n = toInt(num);
  const result = guessResult(gameId, String(n), dayFromEpoch('2021-06-19', 0, n), mark);
  if (hard) result.hard = true;
  return result;
}
