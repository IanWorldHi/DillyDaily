import { NUM, normalize, toInt, guessResult } from './util.js';

export const gameId = 'bandle';

// 'Bandle #1210 5/6'. No known epoch, so the caller dates it by capture day.
const RE = new RegExp(`\\bBandle\\s+#(${NUM})\\s+([1-6X])/6`, 'i');

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  return guessResult(gameId, String(toInt(m[1])), null, m[2]);
}
