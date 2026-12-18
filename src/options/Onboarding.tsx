import { useState } from 'react';
import type { Settings } from '../shared/types';
import { originsFor } from '../shared/hosts';
import { CATALOG } from '../lib/catalog';
import { Button } from '../ui/components/Button';
import { Panel } from '../ui/components/Panel';
import { useToast } from '../ui/components/Toast';
import { CardArt } from '../ui/components/art/CardArt';
import { useSend } from '../ui/hooks/useSend';
import { requestOrigins } from '../ui/permissions';

/** First run: pick dailies, grant site access for all of them in one prompt, done. */
export function Onboarding({ settings }: { settings: Settings }) {
  const toast = useToast();
  const { pending, run } = useSend();
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(settings.dailies.filter((id) => CATALOG.some((g) => g.id === id))),
  );

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const finish = async () => {
    const games = CATALOG.filter((g) => picked.has(g.id));
    // Must be the first thing in the click handler: Chrome only prompts during a user gesture.
    const granted = await requestOrigins([...new Set(games.flatMap(originsFor))]);

    for (const id of settings.dailies) {
      if (!picked.has(id) && CATALOG.some((g) => g.id === id)) {
        if (!(await run({ type: 'REMOVE_DAILY', gameId: id }))) return;
      }
    }
    for (const game of games) {
      if (!(await run({ type: 'ADD_DAILY', gameId: game.id }))) return;
    }
    if (!(await run({ type: 'COMPLETE_ONBOARDING' }))) return;
    toast(
      granted
        ? 'All set! Results will be saved when you press Share in a game.'
        : 'All set! Auto-capture is off, so paste results from the popup, or enable it below.',
      { tone: 'success' },
    );
  };

  return (
    <Panel aria-labelledby="dd-onboard-title" className="dd-opt-section">
      <h2 id="dd-onboard-title" className="dd-display dd-opt-title">
        Pick your dailies
      </h2>
      <p>
        Choose the games you play. When you press <b>Continue</b>, Chrome will ask to let DillyDaily
        read those game sites, only so it can save your result when you press a game’s Share button.
        You can say no and paste results instead.
      </p>
      <fieldset className="dd-catalog">
        <legend className="dd-visually-hidden">Games</legend>
        {CATALOG.map((game) => {
          const id = `dd-pick-${game.id}`;
          return (
            <div key={game.id} className={picked.has(game.id) ? 'dd-pick dd-pick--on' : 'dd-pick'}>
              <input
                id={id}
                type="checkbox"
                checked={picked.has(game.id)}
                onChange={() => toggle(game.id)}
              />
              <label htmlFor={id}>
                <CardArt game={game} className="dd-pick__art" />
                <span>{game.name}</span>
              </label>
            </div>
          );
        })}
      </fieldset>
      <div className="dd-opt-actions">
        <Button onClick={() => void finish()} disabled={pending || picked.size === 0}>
          Continue
        </Button>
        <span className="dd-hint" aria-live="polite">
          {picked.size === 0 ? 'Pick at least one game.' : `${picked.size} selected`}
        </span>
      </div>
    </Panel>
  );
}
