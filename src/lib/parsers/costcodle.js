import { NUM, normalize, toInt, dayFromEpoch, guessResult } from './util.js';

export const gameId = 'costcodle';

// 'Costcodle Classic #1149 3/6' (older shares omit 'Classic'). 'Costcodle Checkout' is a
// different mode and doesn't match. #1 was 2023-09-20.
const RE = new RegExp(`\\bCostcodle\\s+(?:Classic\\s+)?#(${NUM})\\s+([1-6X])/6`, 'i');

export function parse(text) {
  const m = normalize(text).match(RE);
  if (!m) return null;
  const n = toInt(m[1]);
  return guessResult(gameId, String(n), dayFromEpoch('2023-09-20', 1, n), m[2]);
}
