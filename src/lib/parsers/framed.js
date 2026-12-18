import { NUM, normalize, toInt } from './util.js';

export const gameId = 'framed';

// 'Framed #1234' then '🎥 🟥 🟥 🟩 ⬛ ⬛ ⬛': the 1-based position of 🟩 is the score, no 🟩 = fail.
// 'Framed - One Frame Challenge #N' and other modes don't match the header.
const HEADER = new RegExp(`\\bFramed\\s+#(${NUM})`, 'i');
const SQUARE = /🟥|🟩|🟨|🟧|⬛|⬜/gu;

export function parse(text) {
  const normalized = normalize(text);
  const m = normalized.match(HEADER);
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
    puzzleId: String(toInt(m[1])),
    dayKey: null,
    score: failed ? null : hit + 1,
    failed,
    display: `${failed ? 'X' : hit + 1}/6`,
  };
}
