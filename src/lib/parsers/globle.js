import { normalize, monthNameDayKey } from './util.js';
import { formatGuesses } from '../format.js';

export const gameId = 'globle';

// '🌎 Dec 17, 2026 🌍' / '🔥 3 | Avg. Guesses: 5.2' / '🟩 = 4' / '#globle'. No puzzle number:
// the date is the puzzle id, so a share without one is rejected. The score is the '= N' line
// (or "Today's guesses: N" on the live site), never the 'Avg. Guesses' line.
const EQUALS = /^[^\n=:]*=\s*(\d+)\s*$/m;
const TODAY = /Today['’]s guesses:?\s*(\d+)/i;

export function parse(text) {
  const normalized = normalize(text);
  if (!/globle/i.test(normalized)) return null;
  const dayKey = monthNameDayKey(normalized);
  const m = normalized.match(EQUALS) ?? normalized.match(TODAY);
  if (!dayKey || !m) return null;
  const guesses = Number(m[1]);
  return {
    gameId,
    puzzleId: dayKey,
    dayKey,
    score: guesses,
    failed: false,
    display: formatGuesses(guesses),
  };
}
