import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, dayFromEpoch } from './util';
import { formatHints } from '../format';

export const gameId = 'strands';

// 'Strands #8', the theme in quotes, then 🔵 theme words / 🟡 spangram / 💡 hints used.
// There is no fail state; the score is the hint count. #1 was 2024-03-04.
const HEADER = new RegExp(`\\bStrands\\s+#(${NUM})`, 'i');

export function parse(text: string): Parsed | null {
  const normalized = normalize(text);
  const m = HEADER.exec(normalized);
  if (!m) return null;
  const body = normalized.slice(m.index + m[0].length);
  if (!/🔵|🟡|💡/u.test(body)) return null;
  const hints = (body.match(/💡/gu) ?? []).length;
  const n = toInt(m[1] ?? ''); // the group is required by HEADER
  return {
    gameId,
    puzzleId: String(n),
    dayKey: dayFromEpoch('2024-03-04', 1, n),
    score: hints,
    failed: false,
    display: formatHints(hints),
  };
}
