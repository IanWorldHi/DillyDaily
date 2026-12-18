// Comparison providers share one shape: { id, title, getComparison({ game, results, todayKey }) }.
// A future friends provider (reads a group's results from a server) registers here the same way.

import type { DayKey, Game, Result } from '../shared/types';
import type { Verdict } from '../lib/stats';
import * as globalAverages from './globalAverages';

export interface ComparisonArgs {
  game: Game;
  results: Result[];
  todayKey: DayKey;
}

export interface ComparisonRow {
  label: string;
  mine: string;
  theirs: string;
  verdict: Verdict | null;
}

export interface Comparison {
  title: string;
  rows: ComparisonRow[];
  note: string;
  /** URL of the published figure, for the UI to link; null when there is none. */
  source: string | null;
}

export interface Provider {
  id: string;
  title: string;
  getComparison(args: ComparisonArgs): Promise<Comparison>;
}

export const PROVIDERS: Readonly<Record<string, Provider>> = {
  [globalAverages.id]: globalAverages,
};

export function getProvider(id = 'global'): Provider {
  return PROVIDERS[id] ?? globalAverages;
}

export function getComparison(args: ComparisonArgs, providerId = 'global'): Promise<Comparison> {
  return getProvider(providerId).getComparison(args);
}
