import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, dayFromEpoch } from './util';
import { formatPoints } from '../format';

export const gameId = 'timeguessr';

// 'TimeGuessr #1245 — 28,325/50,000'. Only the daily has '#N'; other modes don't match.
// #1245 was 2026-10-27.
const RE = new RegExp(
  `\\bTimeGuessr\\s+#(${NUM})\\s*[-:|]?\\s*(${NUM})\\s*/\\s*50[,. ]?000\\b`,
  'i',
);

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, num = '', points = ''] = m; // groups are required by the regex: defaults never apply
  const n = toInt(num);
  const score = toInt(points);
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
