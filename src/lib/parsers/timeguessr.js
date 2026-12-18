import { NUM, normalize, toInt, dayFromEpoch } from './util.js';
import { formatPoints } from '../format.js';

export const gameId = 'timeguessr';

// 'TimeGuessr #1245 — 28,325/50,000'. Only the daily has '#N'; other modes don't match.
// #1245 was 2026-10-27.
const RE = new RegExp(`\\bTimeGuessr\\s+#(${NUM})\\s*[-:|]?\\s*(${NUM})\\s*/\\s*50[,. ]?000\\b`, 'i');

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = toInt(m[1]);
  const score = toInt(m[2]);
  if (score > 50000) return null;
  return {
    gameId,
    puzzleId: String(n),
    dayKey: dayFromEpoch('2026-10-27', 1245, n),
    score,
    failed: false,
    display: formatPoints(score),
  };
}
