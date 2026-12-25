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
  // The card picked by hovering or the arrow keys, and the card clicked to lock it there.
  const [picked, setPicked] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);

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
  // A locked card wins; else the picked one; by default the first card still to play.
  const lockedCard = cards.find((c) => c.game.id === locked);
  const selected =
    lockedCard ??
    cards.find((c) => c.game.id === picked) ??
    cards.find((c) => !c.result) ??
    cards[0];
  if (!selected) return null; // unreachable: cards is non-empty here
  const tabBase = `${panelId}-hand`;

  const toggleLock = (id: string) => {
    if (lockedCard?.game.id === id) {
      // Unlocking keeps the card shown until the mouse picks another.
      setLocked(null);
      setPicked(id);
    } else setLocked(id);
  };
  const pick = (id: string) => {
    if (!lockedCard) setPicked(id);
  };
  // The arrow keys move the lock along with them; unlocked they just pick.
  const move = (id: string) => {
    if (lockedCard) setLocked(id);
    else setPicked(id);
  };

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
        selectedId={selected.game.id}
        lockedId={lockedCard?.game.id ?? null}
        onToggleLock={toggleLock}
        onLock={setLocked}
        onHover={pick}
        onMove={move}
        panelId={panelId}
        idBase={tabBase}
      />
      <DetailPanel
        id={panelId}
        labelledBy={handTabId(tabBase, selected.game.id)}
        game={selected.game}
        today={selected.result}
        results={results}
        todayKey={today}
      />
      <PasteBox games={allGames(settings)} />
    </>
  );
}
