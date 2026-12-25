import { useRef, useState, type KeyboardEvent } from 'react';
import type { Game, Result } from '../../shared/types';
import { PlayingCard } from '../components/PlayingCard';
import { openGame } from '../navigation';
import { nextIndex } from '../roving';
import { fanLayout, CARD_H } from './fan';
import './Hand.css';

export interface HandCard {
  game: Game;
  result: Result | null;
}

interface Props {
  cards: HandCard[];
  /** The card raised and shown in the panel. */
  selectedId: string;
  /** The card clicked to lock it (drawn inverted), or null when hovering picks the card. */
  lockedId: string | null;
  /** A click: locks a card, or unlocks the locked one. */
  onToggleLock: (gameId: string) => void;
  /** A double-click: locks the card (and the game opens). */
  onLock: (gameId: string) => void;
  /** The mouse moved onto a card (mouse only, not touch). */
  onHover: (gameId: string) => void;
  /** Arrow keys moved to a card. */
  onMove: (gameId: string) => void;
  panelId: string;
  /** Prefix for the card tab ids (see handTabId), so the panel can point back at its tab. */
  idBase: string;
  /** Width of the table area, px. */
  width?: number;
}

export const handTabId = (base: string, gameId: string) => `${base}-${gameId}`;

/**
 * Today's dailies as a fanned hand of cards. A tablist: hovering or the arrows pick a card for the
 * panel, and a click locks it there (inverted) until it is clicked again.
 */
export function Hand({
  cards,
  selectedId,
  lockedId,
  onToggleLock,
  onLock,
  onHover,
  onMove,
  panelId,
  idBase,
  width = 360,
}: Props) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const { poses, scale, contentWidth, scrolls } = fanLayout(cards.length, width);

  // Cards that turned face-up since the last render get the flip animation.
  const playedKey = cards
    .filter((c) => c.result)
    .map((c) => c.game.id)
    .join(',');
  const [seen, setSeen] = useState(playedKey);
  const [flipping, setFlipping] = useState<ReadonlySet<string>>(new Set());
  if (seen !== playedKey) {
    const before = new Set(seen.split(','));
    setSeen(playedKey);
    setFlipping(new Set(playedKey.split(',').filter((id) => id && !before.has(id))));
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const current = cards.findIndex((c) => c.game.id === selectedId);
    const next = nextIndex(e.key, Math.max(0, current), cards.length);
    const id = next === null ? undefined : cards[next]?.game.id;
    if (!id) return;
    e.preventDefault();
    onMove(id);
    refs.current.get(id)?.focus();
  };

  const scaledH = CARD_H * scale;

  return (
    <div
      className={scrolls ? 'dd-hand dd-hand--scroll' : 'dd-hand'}
      onWheel={(e) => {
        // Let a mouse wheel scroll a long hand sideways.
        if (scrolls && Math.abs(e.deltaY) > Math.abs(e.deltaX))
          e.currentTarget.scrollLeft += e.deltaY;
      }}
    >
      <div
        className="dd-hand__strip"
        role="tablist"
        aria-label="Today's hand"
        aria-orientation="horizontal"
        style={{ width: contentWidth }}
      >
        {cards.map(({ game, result }, i) => {
          const pose = poses[i] ?? { x: 0, y: 0, rotate: 0 };
          const selected = game.id === selectedId;
          const locked = game.id === lockedId;
          const status = result
            ? `played, ${result.failed ? 'failed' : result.display}`
            : 'not played yet';
          return (
            <button
              key={game.id}
              ref={(el) => {
                if (el) refs.current.set(game.id, el);
                else refs.current.delete(game.id);
              }}
              id={handTabId(idBase, game.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              aria-label={`${game.name}: ${status}`}
              tabIndex={selected ? 0 : -1}
              className={[
                'dd-hand__slot',
                selected && 'dd-hand__slot--selected',
                locked && 'dd-hand__slot--locked',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: pose.x,
                width: 112 * scale,
                height: scaledH,
                zIndex: selected ? cards.length + 1 : i + 1,
                transform: `translateY(${pose.y}px) rotate(${pose.rotate}deg)`,
              }}
              onClick={(e) => {
                // The second click of a double-click (detail 2) is left to onDoubleClick.
                if (e.detail < 2) onToggleLock(game.id);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') onHover(game.id);
              }}
              onDoubleClick={() => {
                onLock(game.id);
                openGame(game.url);
              }}
              onKeyDown={onKeyDown}
            >
              <span
                className="dd-hand__lift"
                style={{
                  transform: selected ? `rotate(${-pose.rotate / 2}deg) translateY(-22px)` : 'none',
                }}
              >
                <span className="dd-hand__scale" style={{ transform: `scale(${scale})` }}>
                  <PlayingCard game={game} result={result} flip={flipping.has(game.id)} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
