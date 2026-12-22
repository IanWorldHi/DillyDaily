import type { Game } from '../../shared/types';
import { initialsOf } from './art/GenericArt';
import { CREAM, INK } from './art/ink';
import { safeImage, useGameImage } from './GameImages';
import { CUSTOM_GLYPHS, GAME_GLYPHS } from './glyphs';
import './GameIcon.css';

interface Props {
  game: Pick<Game, 'id' | 'name' | 'color' | 'icon'>;
  /** Edge length in px (designed for 16, 20, 24, 32, 40 and 48). */
  size?: number;
  /** Makes the icon an image with this accessible name; without it the icon is decorative. */
  label?: string;
  /** Overrides the stored picture (the icon picker's live preview); null shows none. */
  image?: string | null;
  className?: string;
}

/** The glyph drawn inside a game's badge (24×24 grid): game symbol, custom glyph or initials. */
export function GlyphFor({ game }: { game: Pick<Game, 'id' | 'name' | 'icon'> }) {
  const Catalog = Object.hasOwn(GAME_GLYPHS, game.id) ? GAME_GLYPHS[game.id] : undefined;
  if (Catalog) return <Catalog />;
  const glyph = game.icon?.glyph;
  const Custom = glyph ? CUSTOM_GLYPHS[glyph] : undefined;
  if (Custom) return <Custom />;
  const initials = initialsOf(game.name);
  return (
    <text
      x={12}
      y={initials.length > 1 ? 16 : 17}
      textAnchor="middle"
      fontFamily="'Lilita One', Rubik, sans-serif"
      fontSize={initials.length > 1 ? 11 : 14}
      fill={CREAM}
      stroke={INK}
      strokeWidth={1.6}
      paintOrder="stroke"
    >
      {initials}
    </text>
  );
}

/** A small rounded badge in the game's colour with its symbol: the game at a glance. */
export function GameIcon({ game, size = 24, label, image, className }: Props) {
  const stored = useGameImage(game.id);
  const picture = safeImage(image === undefined ? stored : image);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      className={['dd-gicon', className].filter(Boolean).join(' ')}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        borderWidth: size <= 20 ? 1.5 : size <= 32 ? 2 : 2.5,
        backgroundColor: game.icon?.color ?? game.color,
      }}
      {...a11y}
    >
      {picture ? (
        <img src={picture} alt="" draggable={false} />
      ) : (
        <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
          <GlyphFor game={game} />
        </svg>
      )}
    </span>
  );
}
