import type { Parsed } from '../../shared/types';
import * as wordle from './wordle';
import * as connections from './connections';
import * as strands from './strands';
import * as mini from './mini';
import * as krillion from './krillion';
import * as timeguessr from './timeguessr';
import * as geoguessr from './geoguessr';
import * as worldle from './worldle';
import * as framed from './framed';
import * as costcodle from './costcodle';
import * as bandle from './bandle';
import * as globle from './globle';
import * as tradle from './tradle';

export interface Parser {
  gameId: string;
  parse(text: string): Parsed | null;
}

export const PARSERS: readonly Parser[] = [
  wordle,
  connections,
  strands,
  mini,
  krillion,
  timeguessr,
  geoguessr,
  worldle,
  framed,
  costcodle,
  bandle,
  globle,
  tradle,
];

// Each parser anchors on its own game name, so at most one should match; first wins.
export function parseShare(text: string): Parsed | null {
  for (const parser of PARSERS) {
    const parsed = parser.parse(text);
    if (parsed) return parsed;
  }
  return null;
}
