import { lazy, Suspense, useCallback } from 'react';
import type { Snapshot } from '../../data/read';
import type { DailyPerks } from '../../arcade/perks';
import type { DayKey } from '../../shared/types';
import { resultOn, trackedGames } from '../games';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useToast } from '../components/Toast';
import { LIMITS } from '../../shared/messages';
import { send } from '../api';
import './views.css';
import './arcade-view.css';

// Loaded on first visit so the game code doesn't slow down opening the popup.
const Arcade = lazy(() => import('../../arcade/Arcade'));

export function ArcadeView({ snapshot, today }: { snapshot: Snapshot; today: DayKey }) {
  const toast = useToast();
  const tracked = trackedGames(snapshot.settings);
  const perks: DailyPerks = {
    cleared: tracked.filter((g) => resultOn(snapshot.results, g.id, today)).length,
    total: tracked.length,
  };

  // The game calls this once per run, even when the popup closes mid-run, so it must not wait on
  // React state: fire the command and report only if the page is still here to show it.
  const onRunEnd = useCallback(
    (score: number) => {
      void send({
        type: 'RECORD_ARCADE_RUN',
        score: Math.min(LIMITS.arcadeScore, Math.max(0, Math.floor(score))),
      }).then((reply) => {
        if (reply.ok && reply.data.isNew)
          toast(`New best! ${reply.data.arcade.high}`, { tone: 'success' });
      });
    },
    [toast],
  );

  return (
    <div className="dd-arcade-view">
      <ErrorBoundary>
        <Suspense
          fallback={<p className="dd-title-text dd-arcade-view__loading">Shuffling the deck…</p>}
        >
          <Arcade high={snapshot.arcade.high} onRunEnd={onRunEnd} perks={perks} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
