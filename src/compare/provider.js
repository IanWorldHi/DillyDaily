// Comparison providers share one shape: { id, title, getComparison({ game, results, todayKey }) }.
// A future friends provider (reads a group's results from a server) registers here the same way.

import * as globalAverages from './globalAverages.js';

export const PROVIDERS = {
  [globalAverages.id]: globalAverages,
};

export function getProvider(id = 'global') {
  return PROVIDERS[id] ?? PROVIDERS.global;
}

/** @returns {Promise<{ title, rows: { label, mine, theirs, verdict }[], note, source }>} */
export function getComparison(args, providerId = 'global') {
  return getProvider(providerId).getComparison(args);
}
