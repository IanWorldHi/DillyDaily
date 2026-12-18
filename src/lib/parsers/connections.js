import { NUM, normalize, toInt, dayFromEpoch } from './util.js';
import { formatMistakes } from '../format.js';

export const gameId = 'connections';

// 'Connections\nPuzzle #1249' then one row of 4 squares per guess. A single-colour row is a
// solved group, a mixed row is a mistake; 4 mistakes ends the game. #1 was 2023-06-12.
// 'Connections: Sports Edition' (a different game) doesn't match the header.
const HEADER = new RegExp(`\\bConnections\\s*(?:Puzzle\\s*)?#(${NUM})`, 'i');
const ROW = /^[🟨🟩🟦🟪]{4}$/u;

export function parse(text) {
  const normalized = normalize(text);
  const m = normalized.match(HEADER);
  if (!m) return null;
  const rows = normalized
    .slice(m.index + m[0].length)
    .split('\n')
    .map((line) => line.replace(/\s/g, ''))
    .filter((line) => ROW.test(line));
  if (rows.length === 0) return null;
  const mistakes = rows.filter((row) => new Set(row).size > 1).length;
  const failed = mistakes >= 4;
  const n = toInt(m[1]);
  return {
    gameId,
    puzzleId: String(n),
    dayKey: dayFromEpoch('2023-06-12', 1, n),
    score: failed ? null : mistakes,
    failed,
    display: failed ? 'X (4)' : formatMistakes(mistakes),
  };
}
