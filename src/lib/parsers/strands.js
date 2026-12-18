import { NUM, normalize, toInt, dayFromEpoch } from './util.js';
import { formatHints } from '../format.js';

export const gameId = 'strands';

// 'Strands #8', the theme in quotes, then 🔵 theme words / 🟡 spangram / 💡 hints used.
// There is no fail state; the score is the hint count. #1 was 2024-03-04.
const HEADER = new RegExp(`\\bStrands\\s+#(${NUM})`, 'i');

export function parse(text) {
  const normalized = normalize(text);
  const m = normalized.match(HEADER);
  if (!m) return null;
  const body = normalized.slice(m.index + m[0].length);
  if (!/🔵|🟡|💡/u.test(body)) return null;
  const hints = (body.match(/💡/gu) ?? []).length;
  const n = toInt(m[1]);
  return {
    gameId,
    puzzleId: String(n),
    dayKey: dayFromEpoch('2024-03-04', 1, n),
    score: hints,
    failed: false,
    display: formatHints(hints),
  };
}
