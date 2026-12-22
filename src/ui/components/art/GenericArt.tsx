import type { CustomIcon } from '../../../shared/types';
import { CUSTOM_GLYPHS } from '../glyphs';
import { CREAM, INK } from './ink';

/** Up to two letters for a custom game: initials of the first words, or the first two letters. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((w) => w[0])
          .join('')
      : name.trim().slice(0, 2);
  return letters.toUpperCase() || '?';
}

/** A custom game's card art: its glyph (or initials) on a medallion in its colour. */
export function GenericArt({
  name,
  color,
  icon,
}: {
  name: string;
  color: string;
  icon?: CustomIcon;
}) {
  const Glyph = icon?.glyph ? CUSTOM_GLYPHS[icon.glyph] : undefined;
  return (
    <g>
      <circle cx={50} cy={50} r={38} fill={icon?.color ?? color} stroke={INK} strokeWidth={3} />
      {Glyph ? (
        <svg x={20} y={20} width={60} height={60} viewBox="0 0 24 24">
          <Glyph />
        </svg>
      ) : (
        <>
          <circle cx={50} cy={50} r={27} fill={CREAM} stroke={INK} strokeWidth={2.6} />
          <text
            x={50}
            y={59}
            textAnchor="middle"
            fontFamily="'Lilita One'"
            fontSize={26}
            fill={INK}
          >
            {initialsOf(name)}
          </text>
        </>
      )}
      <path
        d="M24 34C30 22 40 16 52 15"
        stroke="#fff"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        opacity={0.6}
      />
    </g>
  );
}
