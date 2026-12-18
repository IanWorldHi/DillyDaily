import type { DayKey, Parsed } from '../../shared/types';
import { NUM, normalize, toInt, makeDayKey } from './util';
import { formatPoints } from '../format';

export const gameId = 'geoguessr';

// 'GeoGuessr Daily · 11/11/2026 · 18,234 🥈' (perfect: '🌟 25,000 🌟'). The date follows the
// account locale, so it is also the puzzle id.
const RE = new RegExp(
  `\\bGeoGuessr Daily\\b[^\\n\\d]*(\\d{1,4})([./-])(\\d{1,2})[./-](\\d{1,4})[^\\n\\d]*(${NUM})`,
  'i',
);

// Accepts Y-M-D, D.M.Y (dotted dates are day-first) and slash dates. A slash date with a part
// over 12 is unambiguous; when both parts are <= 12 we assume US M/D/Y, the researched format.
function readDate(a: string, sep: string, b: string, c: string): DayKey | null {
  if (a.length === 4) return makeDayKey(Number(a), Number(b), Number(c));
  if (c.length !== 4) return null;
  const [x, y, year] = [Number(a), Number(b), Number(c)];
  const dayFirst = sep === '.' || x > 12;
  return dayFirst ? makeDayKey(year, y, x) : makeDayKey(year, x, y);
}

export function parse(text: string): Parsed | null {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const [, a = '', sep = '', b = '', c = '', num = ''] = m; // groups are required by the regex: defaults never apply
  const dayKey = readDate(a, sep, b, c);
  const score = toInt(num);
  if (!dayKey || score > 25000) return null;
  return {
    gameId,
    puzzleId: dayKey,
    dayKey,
    score,
    failed: false,
    display: formatPoints(score),
  };
}
