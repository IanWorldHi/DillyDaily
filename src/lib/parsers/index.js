import * as wordle from './wordle.js';
import * as connections from './connections.js';
import * as strands from './strands.js';
import * as mini from './mini.js';
import * as krillion from './krillion.js';
import * as timeguessr from './timeguessr.js';
import * as geoguessr from './geoguessr.js';
import * as worldle from './worldle.js';
import * as framed from './framed.js';
import * as costcodle from './costcodle.js';
import * as bandle from './bandle.js';
import * as globle from './globle.js';
import * as tradle from './tradle.js';

export const PARSERS = [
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
export function parseShare(text) {
  for (const parser of PARSERS) {
    const parsed = parser.parse(text);
    if (parsed) return parsed;
  }
  return null;
}
