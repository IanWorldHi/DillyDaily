import { normalize, dayFromEpoch } from './util.js';
import { formatPoints } from '../format.js';

export const gameId = 'krillion';

// 'Krillion #103 🦐\n365' or one-line 'Krillion #119 🦐 365  🏮🦑…'. Max 700. #1 was 2026-07-16.
// Archive ('Krillion ⟲ #') and unlimited ('Krillion ∞ #') put a symbol before '#' and don't
// match. Plain \d+ on purpose: '#119 365' must not read as the number 119,365.
const RE = /\bKrillion\s+#(\d+)[^\d\p{L}]*(\d+)/u;

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = Number(m[1]);
  const score = Number(m[2]);
  if (score > 700) return null;
  return {
    gameId,
    puzzleId: String(n),
    dayKey: dayFromEpoch('2026-07-16', 1, n),
    score,
    failed: false,
    display: formatPoints(score),
  };
}
