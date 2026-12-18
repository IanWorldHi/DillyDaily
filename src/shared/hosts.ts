// Which site access each game needs. Used by extension pages (to ask for and check permission)
// and by the background (to register content scripts only where permission was granted).

import type { Game } from './types';

/** Permission origin for a hostname, in the form chrome.permissions expects. */
export const originFor = (host: string): string => `https://${host}/*`;

/** Origins to request for a game. Custom games have no hosts, so this is empty for them. */
export function originsFor(game: Pick<Game, 'hosts'>): string[] {
  return [...new Set(game.hosts.map(originFor))];
}

// Some hosts serve far more than games; inject only on the game paths there.
const NARROW_PATHS: Record<string, string[]> = {
  'www.nytimes.com': ['/games/*', '/crosswords/*'],
};

/** Content-script match patterns for a granted hostname. */
export function matchPatternsFor(host: string): string[] {
  const paths = NARROW_PATHS[host];
  return paths ? paths.map((p) => `https://${host}${p}`) : [originFor(host)];
}

/** Hostname of a permission origin like 'https://krillion.io/*', or null if it isn't one. */
export function hostOfOrigin(origin: string): string | null {
  const match = /^https:\/\/([a-z0-9.-]+)\/\*$/.exec(origin);
  return match?.[1] ?? null;
}

/** Hosts still needed by the games in `games` (used to decide which permissions can be released). */
export function hostsNeeded(games: readonly Pick<Game, 'hosts'>[]): Set<string> {
  return new Set(games.flatMap((g) => g.hosts));
}
