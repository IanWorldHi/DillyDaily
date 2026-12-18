import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt } from './util';

export const gameId = 'framed';

// 'Framed #1234' then '🎥 🟥 🟥 🟩 ⬛ ⬛ ⬛': the 1-based position of 🟩 is the score, no 🟩 = fail.
// 'Framed - One Frame Challenge #N' and other modes don't match the header.
const HEADER = new RegExp(`\\bFramed\\s+#(${NUM})`, 'i');
const SQUARE = /🟥|🟩|🟨|🟧|⬛|⬜/gu;

export function parse(text: string): Parsed | null {
  const normalized = normalize(text);
  const m = HEADER.exec(normalized);
  if (!m) return null;
  const squares = normalized
    .slice(m.index + m[0].length)
    .split('\n')
    .map((line) => line.match(SQUARE))
    .find(Boolean);
  if (!squares) return null;
  const hit = squares.indexOf('🟩');
  const failed = hit === -1;
  return {
    gameId,
    puzzleId: String(toInt(m[1] ?? '')), // the group is required by HEADER
    dayKey: null,
    score: failed ? null : hit + 1,
    failed,
    display: `${failed ? 'X' : hit + 1}/6`,
  };
}
