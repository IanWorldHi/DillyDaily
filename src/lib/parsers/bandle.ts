import type { Parsed } from '../../shared/types';
import { NUM, normalize, toInt, guessResult } from './util';

export const gameId = 'bandle';

// 'Bandle #1210 5/6'. No known epoch, so the caller dates it by capture day.
const RE = new RegExp(`\\bBandle\\s+#(${NUM})\\s+([1-6X])/6`, 'i');

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, num = '', mark = ''] = m; // groups are required by the regex: defaults never apply
  return guessResult(gameId, String(toInt(num)), null, mark);
}
