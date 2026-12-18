import { useMemo } from 'react';
import type { Game, Settings } from '../shared/types';
import { originsFor } from '../shared/hosts';
import { CATALOG } from '../lib/catalog';
import { Button, ExternalButton } from '../ui/components/Button';
import { Panel } from '../ui/components/Panel';
import { useToast } from '../ui/components/Toast';
import { CardArt } from '../ui/components/art/CardArt';
import { trackedGames } from '../ui/games';
import { useSend } from '../ui/hooks/useSend';
import { requestOrigins } from '../ui/permissions';
import { useSiteAccess } from './useSiteAccess';

export function ManageSection({ settings }: { settings: Settings }) {
  const toast = useToast();
  const { pending, run } = useSend();
  const tracked = useMemo(() => trackedGames(settings), [settings]);
  const untracked = useMemo(
    () => CATALOG.filter((g) => !settings.dailies.includes(g.id)),
    [settings],
  );
  const { access, refresh } = useSiteAccess(tracked);

  const enable = async (game: Game) => {
    const granted = await requestOrigins(originsFor(game)); // first: needs the click's user gesture
    refresh();
    toast(
      granted ? `Auto-capture is on for ${game.name}.` : `Auto-capture stays off for ${game.name}.`,
    );
  };

  const add = async (game: Game) => {
    // Ask in the click handler, then add the game whatever the answer: paste still works.
    const granted = await requestOrigins(originsFor(game));
    const data = await run({ type: 'ADD_DAILY', gameId: game.id });
    if (data)
      toast(`Added ${game.name}${granted ? '' : ' (auto-capture off)'}.`, { tone: 'success' });
  };

  const remove = async (game: Game) => {
    const data = await run({ type: 'REMOVE_DAILY', gameId: game.id });
    if (data) toast(`Removed ${game.name}. Its results are kept.`);
  };

  return (
    <>
      <Panel aria-labelledby="dd-manage-title" className="dd-opt-section">
        <h2 id="dd-manage-title" className="dd-display dd-opt-title">
          Your dailies
        </h2>
        {tracked.length === 0 ? (
          <p className="dd-hint">No dailies yet. Add some below.</p>
        ) : (
          <ol className="dd-manage">
            {tracked.map((game, i) => {
              const auto = game.hosts.length === 0 ? null : access[game.id];
              return (
                <li key={game.id} className="dd-manage__row">
                  <CardArt game={game} className="dd-manage__art" />
                  <div className="dd-manage__info">
                    <span className="dd-manage__name">{game.name}</span>
                    <span className="dd-hint">
                      {game.hosts.length === 0
                        ? game.custom
                          ? 'Custom game: mark it done from the popup'
                          : 'Paste results from the popup'
                        : auto === undefined
                          ? 'Checking auto-capture…'
                          : auto
                            ? 'Auto-capture: on'
                            : 'Auto-capture: off'}
                    </span>
                  </div>
                  <div className="dd-manage__buttons">
                    {auto === false && (
                      <Button size="sm" variant="accent" onClick={() => void enable(game)}>
                        Enable
                      </Button>
                    )}
                    {game.url && (
                      <ExternalButton
                        size="sm"
                        variant="plain"
                        href={game.url}
                        aria-label={`Open ${game.name}`}
                      >
                        ↗
                      </ExternalButton>
                    )}
                    <Button
                      size="sm"
                      variant="plain"
                      aria-label={`Move ${game.name} up`}
                      disabled={pending || i === 0}
                      onClick={() => void run({ type: 'MOVE_DAILY', gameId: game.id, dir: -1 })}
                    >
                      ↑
                    </Button>
                    <Button
                      size="sm"
                      variant="plain"
                      aria-label={`Move ${game.name} down`}
                      disabled={pending || i === tracked.length - 1}
                      onClick={() => void run({ type: 'MOVE_DAILY', gameId: game.id, dir: 1 })}
                    >
                      ↓
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Remove ${game.name}`}
                      disabled={pending}
                      onClick={() => void remove(game)}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      {untracked.length > 0 && (
        <Panel aria-labelledby="dd-add-title" className="dd-opt-section">
          <h2 id="dd-add-title" className="dd-display dd-opt-title">
            Add a daily
          </h2>
          <ul className="dd-catalog dd-catalog--add">
            {untracked.map((game) => (
              <li key={game.id} className="dd-pick">
                <CardArt game={game} className="dd-pick__art" />
                <span>{game.name}</span>
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() => void add(game)}
                  aria-label={`Add ${game.name}`}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
