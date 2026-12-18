// Short strings for the playing cards, where space is a few characters wide.

import type { Game, Result } from '../shared/types';
import { formatPoints } from '../lib/format';

export function compactPoints(n: number): string {
  if (Math.abs(n) >= 10_000) return `${Math.round(n / 100) / 10}k`;
  return formatPoints(n);
}

/** The big corner index on a face-up card: '3/6', 'X/6', '455', '28.3k', '0:31', '✓'. */
export function cornerScore(game: Game, result: Result): string {
  const { kind, max } = game.scoring;
  if (result.failed) return max ? `X/${max}` : 'X';
  if (result.score == null || kind === 'check') return '✓';
  switch (kind) {
    case 'guesses':
      return max ? `${result.score}/${max}` : String(result.score);
    case 'points':
      return compactPoints(result.score);
    case 'time':
      return result.display.length <= 6 ? result.display : String(result.score);
    default:
      return String(result.score);
  }
}

/** The line under the art: rank when the game showed one, else the puzzle number, else the score. */
export function cardNote(result: Result): string {
  if (result.percentile != null) return `Top ${Math.max(1, Math.round(100 - result.percentile))}%`;
  if (/^\d+$/.test(result.puzzleId)) return `#${formatPoints(Number(result.puzzleId))}`;
  return result.source === 'manual' ? 'Done' : result.display;
}
