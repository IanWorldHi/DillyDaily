import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, dayFromEpoch, guessResult } from './util';

export const gameId = 'tradle';

// '#Tradle #1747 3/6 🙈' — 🙈/🌀 = hard modes. The game's source numbers days as whole days
// since START_DATE 2022-03-06, so that date is #0. It also has a '#AprilFoolsDay' tag variant.
const RE = new RegExp(
  `#?\\bTradle\\s+(?:#AprilFoolsDay\\s+)?#(${NUM})\\s+([1-6X])/6[ \\t]*(🙈|🌀)?`,
  'iu',
);

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, num = '', mark = '', hard] = m; // num and mark are required by RE
  const n = toInt(num);
  const result = guessResult(gameId, String(n), dayFromEpoch('2022-03-06', 0, n), mark);
  if (hard) result.hard = true;
  return result;
}
