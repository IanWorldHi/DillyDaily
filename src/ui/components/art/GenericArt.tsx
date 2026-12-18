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

export function GenericArt({ name, color }: { name: string; color: string }) {
  return (
    <g>
      <circle cx={50} cy={50} r={38} fill={color} stroke={INK} strokeWidth={3} />
      <circle cx={50} cy={50} r={27} fill={CREAM} stroke={INK} strokeWidth={2.6} />
      <path
        d="M24 34C30 22 40 16 52 15"
        stroke="#fff"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        opacity={0.6}
      />
      <text x={50} y={59} textAnchor="middle" fontFamily="'Lilita One'" fontSize={26} fill={INK}>
        {initialsOf(name)}
      </text>
    </g>
  );
}
