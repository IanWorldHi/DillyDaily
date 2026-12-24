import { useId, useState } from 'react';
import type { DayKey } from '../../shared/types';
import type { Snapshot } from '../../data/read';
import { allClearedStreak } from '../../lib/streaks';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { allGames, dayKeysByGame, resultOn, trackedGames } from '../games';
import { DetailPanel } from '../hand/DetailPanel';
import { Hand, handTabId, type HandCard } from '../hand/Hand';
import { PasteBox } from '../hand/PasteBox';
import { openOptions } from '../navigation';
import './views.css';

export function HandView({ snapshot, today }: { snapshot: Snapshot; today: DayKey }) {
  const { settings, results } = snapshot;
  const panelId = useId();
  // undefined: not chosen yet (use the default pick); null: the player unselected every card.
  const [picked, setPicked] = useState<string | null | undefined>(undefined);

  const cards: HandCard[] = trackedGames(settings).map((game) => ({
    game,
    result: resultOn(results, game.id, today),
  }));

  if (!settings.onboarded) {
    return (
      <Panel className="dd-view-card" aria-labelledby={`${panelId}-welcome`}>
        <h2 id={`${panelId}-welcome`} className="dd-display dd-view-card__title">
          Welcome to DillyDaily
        </h2>
        <p>
          Pick the daily games you play and DillyDaily will keep score: streaks, bests and how you
          compare.
        </p>
        <Button onClick={openOptions}>Set up</Button>
      </Panel>
    );
  }

  if (cards.length === 0) {
    return (
      <Panel className="dd-view-card" aria-labelledby={`${panelId}-empty`}>
        <h2 id={`${panelId}-empty`} className="dd-display dd-view-card__title">
          Your hand is empty
        </h2>
        <p>Add the daily games you play to deal today’s hand.</p>
        <Button onClick={openOptions}>Add dailies</Button>
      </Panel>
    );
  }

  const cleared = cards.filter((c) => c.result).length;
  const streak = allClearedStreak(
    dayKeysByGame(results),
    cards.map((c) => c.game.id),
    today,
  );
  // Default pick: the first card still to play, else the first card.
  const selected =
    picked === null
      ? null
      : (cards.find((c) => c.game.id === picked) ?? cards.find((c) => !c.result) ?? cards[0]);
  const tabBase = `${panelId}-hand`;

  return (
    <>
      <div
        className="dd-chips"
        aria-label={`Streak ${streak} ${streak === 1 ? 'day' : 'days'}, ${cleared} of ${cards.length} cleared today`}
        role="group"
      >
        <div className="dd-chip dd-chip--1">
          <small>STREAK</small>
          <b className="dd-display">{streak}</b>
        </div>
        <span className="dd-chips__x dd-display dd-title-text" aria-hidden="true">
          ×
        </span>
        <div className="dd-chip dd-chip--2">
          <small>CLEARED</small>
          <b className="dd-display">
            {cleared}/{cards.length}
          </b>
        </div>
      </div>
      <Hand
        cards={cards}
        selectedId={selected?.game.id ?? null}
        onSelect={setPicked}
        panelId={panelId}
        idBase={tabBase}
      />
      {selected ? (
        <DetailPanel
          id={panelId}
          labelledBy={handTabId(tabBase, selected.game.id)}
          game={selected.game}
          today={selected.result}
          results={results}
          todayKey={today}
        />
      ) : (
        <Panel id={panelId} className="dd-view-card">
          <p>Pick a card to see today’s score, your streak and how you compare.</p>
        </Panel>
      )}
      <PasteBox games={allGames(settings)} />
    </>
  );
}
