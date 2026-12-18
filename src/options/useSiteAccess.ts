import { useCallback, useEffect, useState } from 'react';
import type { Game } from '../shared/types';
import { originsFor } from '../shared/hosts';
import { hasOrigins, onPermissionsChanged } from '../ui/permissions';

/**
 * Whether each game's sites are granted (missing while checking). Custom games have no sites.
 * `games` must be memoised by the caller: a new array re-checks every game.
 */
export function useSiteAccess(games: Game[]): {
  access: Record<string, boolean | null>;
  refresh: () => void;
} {
  const [access, setAccess] = useState<Record<string, boolean | null>>({});
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => onPermissionsChanged(refresh), [refresh]);

  useEffect(() => {
    let live = true;
    const withSites = games.filter((g) => g.hosts.length > 0);
    void Promise.all(
      withSites.map(async (g) => [g.id, await hasOrigins(originsFor(g))] as const),
    ).then((entries) => {
      if (live) setAccess(Object.fromEntries(entries));
    });
    return () => {
      live = false;
    };
  }, [games, version]);

  return { access, refresh };
}
