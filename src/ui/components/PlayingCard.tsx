import type { Game, Result } from '../../shared/types';
import { cardNote, cornerScore } from '../scoreText';
import { CardArt } from './art/CardArt';
import { GameIcon } from './GameIcon';
import './PlayingCard.css';

interface Props {
  game: Game;
  /** Today's result: face-up when present, face-down when null. */
  result: Result | null;
  /** Play the flip-over animation (only when the card was just turned face-up). */
  flip?: boolean;
}

/** One card of the hand. Purely visual: the Hand wraps it in the focusable control. */
export function PlayingCard({ game, result, flip = false }: Props) {
  if (!result) {
    return (
      <div className="dd-card dd-card--back">
        {/* Corner index (name + icon, like rank + suit): stays readable in a tight fan. */}
        <div className="dd-card__corner">
          <span className="dd-card__short">{game.short}</span>
          <GameIcon game={game} size={20} />
        </div>
        <div className="dd-card__emblem">
          <GameIcon game={game} size={34} />
        </div>
        <div className="dd-card__ribbon dd-display">{game.name}</div>
      </div>
    );
  }
  const score = cornerScore(game, result);
  return (
    <div className={flip ? 'dd-card dd-card--up dd-card--flip' : 'dd-card dd-card--up'}>
      <div className="dd-card__idx">
        <span className="dd-display">{score}</span>
        <small>{game.name}</small>
      </div>
      <CardArt game={game} className="dd-card__art" />
      <div className="dd-card__note">{cardNote(result)}</div>
      <div className="dd-card__idx dd-card__idx--flip dd-display">{score}</div>
    </div>
  );
}
