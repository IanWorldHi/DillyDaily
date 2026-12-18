import { NUM, normalize, toInt, dayFromEpoch, guessResult } from './util.js';

export const gameId = 'tradle';

// '#Tradle #1747 3/6 🙈' — 🙈/🌀 = hard modes. The game's source numbers days as whole days
// since START_DATE 2022-03-06, so that date is #0. It also has a '#AprilFoolsDay' tag variant.
const RE = new RegExp(
  `#?\\bTradle\\s+(?:#AprilFoolsDay\\s+)?#(${NUM})\\s+([1-6X])/6[ \\t]*(🙈|🌀)?`,
  'iu',
);

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = toInt(m[1]);
  const result = guessResult(gameId, String(n), dayFromEpoch('2022-03-06', 0, n), m[2]);
  if (m[3]) result.hard = true;
  return result;
}
