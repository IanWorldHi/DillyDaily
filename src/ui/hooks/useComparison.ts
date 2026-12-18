import { useEffect, useState } from 'react';
import type { DayKey, Game, Result } from '../../shared/types';
import { getComparison, type Comparison } from '../../compare/provider';

/** The comparison for one game, or null while it loads (or if the provider failed). */
export function useComparison(
  game: Game | null,
  results: Result[],
  todayKey: DayKey,
): Comparison | null {
  const [state, setState] = useState<{ gameId: string | null; value: Comparison | null }>({
    gameId: null,
    value: null,
  });

  useEffect(() => {
    if (!game) return;
    let live = true;
    getComparison({ game, results, todayKey }).then(
      (value) => live && setState({ gameId: game.id, value }),
      () => live && setState({ gameId: game.id, value: null }),
    );
    return () => {
      live = false;
    };
  }, [game, results, todayKey]);

  return game && state.gameId === game.id ? state.value : null;
}
