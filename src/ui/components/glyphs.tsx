// Icon-scale symbols, drawn on a 24×24 grid: one simple shape per catalog game (a legible
// shorthand of its card art) and the glyphs a custom game can wear. Flat fills, ink outlines.

import type { ReactElement } from 'react';
import type { GlyphId } from '../../shared/types';
import { CREAM, INK } from './art/ink';

const SKY = '#8ecae6';
const GOLD = '#f0b429';

/** Outline props shared by every shape. */
const LINE = {
  stroke: INK,
  strokeWidth: 1.5,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;
const SHAPE = { ...LINE, fill: CREAM } as const;
const DETAIL = { ...LINE, fill: 'none', strokeWidth: 1.2 } as const;

/** An n-pointed star around (cx, cy), radii R (points) and r (inner corners). */
function starPath(cx: number, cy: number, R: number, r: number, n: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

const PIN = 'M12 21C12 21 5.5 14.5 5.5 9.8A6.5 6.5 0 0 1 18.5 9.8C18.5 14.5 12 21 12 21Z';

/** Catalog games, keyed by game id. */
export const GAME_GLYPHS: Record<string, () => ReactElement> = {
  wordle: () => (
    <g {...LINE}>
      <rect x={4} y={4} width={7.5} height={7.5} rx={1.5} fill={GOLD} />
      <rect x={12.5} y={4} width={7.5} height={7.5} rx={1.5} fill="#8f8a7a" />
      <rect x={4} y={12.5} width={7.5} height={7.5} rx={1.5} fill="#3f7a2e" />
      <rect x={12.5} y={12.5} width={7.5} height={7.5} rx={1.5} fill="#3f7a2e" />
    </g>
  ),
  connections: () => (
    <g {...LINE}>
      <rect x={3.5} y={4} width={17} height={7.5} rx={2.5} fill="#f9df6d" />
      <rect x={3.5} y={12.5} width={8} height={7.5} rx={2.5} fill="#b0c4ef" />
      <rect x={12.5} y={12.5} width={8} height={7.5} rx={2.5} fill="#ba81c5" />
    </g>
  ),
  strands: () => (
    <g>
      <path
        d="M6 17L12 7.5L18 15"
        fill="none"
        stroke={INK}
        strokeWidth={4.6}
        strokeLinejoin="round"
      />
      <path
        d="M6 17L12 7.5L18 15"
        fill="none"
        stroke={GOLD}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <circle cx={6} cy={17} r={3.3} {...SHAPE} />
      <circle cx={12} cy={7.5} r={3.3} {...SHAPE} fill={GOLD} />
      <circle cx={18} cy={15} r={3.3} {...SHAPE} />
    </g>
  ),
  mini: () => (
    <g>
      <rect x={4} y={4} width={16} height={16} rx={1.5} {...SHAPE} />
      <rect x={4} y={4} width={5.33} height={5.33} fill={INK} />
      <rect x={14.67} y={14.67} width={5.33} height={5.33} fill={INK} />
      <path d="M9.33 4V20M14.67 4V20M4 9.33H20M4 14.67H20" {...DETAIL} strokeWidth={1} />
      <rect x={4} y={4} width={16} height={16} rx={1.5} {...LINE} fill="none" />
    </g>
  ),
  krillion: () => (
    <g fill="none" strokeLinecap="round">
      <path d="M9.4 10.2L12 11.4M9 13L11.8 13M9.9 15.4L12.2 14.2" stroke={INK} strokeWidth={1.2} />
      <path d="M13.6 16.4L19.6 14.4L18.4 18L19.6 21.4L13.6 19.6Z" {...SHAPE} fill="#ffb59e" />
      <path d="M17 7C12 4 5 7 5 12.5C5 17 9.5 19.5 14.5 18" stroke={INK} strokeWidth={7} />
      <path d="M17 7C12 4 5 7 5 12.5C5 17 9.5 19.5 14.5 18" stroke="#ffb59e" strokeWidth={4} />
      <path d="M17.5 6L21 3.5M17.8 7.6L21.5 7" stroke={INK} strokeWidth={1.2} />
      <circle cx={15.6} cy={6.6} r={1} fill={INK} />
    </g>
  ),
  timeguessr: () => (
    <g>
      <path
        d="M8 5.5H16C16 10 12.6 10.8 12.6 12C12.6 13.2 16 14 16 18.5H8C8 14 11.4 13.2 11.4 12C11.4 10.8 8 10 8 5.5Z"
        {...SHAPE}
        fill="#e8f1f5"
      />
      <path d="M9.6 18C10 15.8 12 14.8 12 14.8S14 15.8 14.4 18Z" fill={GOLD} />
      <rect x={5.5} y={3} width={13} height={2.6} rx={1} {...SHAPE} fill="#a0652e" />
      <rect x={5.5} y={18.4} width={13} height={2.6} rx={1} {...SHAPE} fill="#a0652e" />
    </g>
  ),
  geoguessr: () => (
    <g>
      <path d={PIN} {...SHAPE} fill="#e8463c" />
      <circle cx={12} cy={9.8} r={2.6} {...SHAPE} />
    </g>
  ),
  worldle: () => (
    <path
      d="M6 9L9 5.5L13 6.8L15.2 4.5L18.8 7.2L17.6 11L19.6 14L16 18.6L12.2 17.2L9 19.6L6.4 16L7.6 12.6Z"
      {...SHAPE}
    />
  ),
  framed: () => (
    <g>
      <rect x={3.5} y={5.5} width={17} height={13} rx={1.5} {...LINE} fill="#2a2622" />
      <rect x={5.5} y={9.2} width={13} height={5.6} fill={SKY} />
      <g fill={CREAM}>
        {[5.4, 9.4, 13.4, 17.4].map((x) => (
          <g key={x}>
            <rect x={x} y={6.8} width={1.6} height={1.4} />
            <rect x={x} y={15.8} width={1.6} height={1.4} />
          </g>
        ))}
      </g>
    </g>
  ),
  costcodle: () => (
    <g>
      <path d="M12.5 3.5H20.5V11.5L11.5 20.5L3.5 12.5Z" {...SHAPE} />
      <circle cx={17} cy={7} r={1.5} {...LINE} fill="#d3443c" />
      <path d="M8.5 12.5L11.5 15.5M10.5 10.5L13.5 13.5" {...DETAIL} />
    </g>
  ),
  bandle: () => (
    <g>
      <path d="M9.8 17V6.2L19.2 4V15" {...LINE} fill="none" strokeWidth={1.8} />
      <path d="M9.8 6.2L19.2 4V7.2L9.8 9.4Z" {...SHAPE} />
      <ellipse cx={7.4} cy={17.4} rx={3} ry={2.3} transform="rotate(-20 7.4 17.4)" {...SHAPE} />
      <ellipse cx={16.8} cy={15.4} rx={3} ry={2.3} transform="rotate(-20 16.8 15.4)" {...SHAPE} />
    </g>
  ),
  globle: () => (
    <g>
      <circle cx={12} cy={12} r={8.2} {...SHAPE} fill="#9ad0f5" />
      <path
        d="M6.8 9.5C8.4 7 11.4 7.6 11.4 10C11.4 12 9 12 8.5 14.2C7 13.6 6 11.6 6.8 9.5Z"
        {...SHAPE}
        fill="#6fb04a"
        strokeWidth={1.1}
      />
      <path
        d="M13.6 14.2C15 12.6 17.6 13.6 17.1 15.6C16.2 17.6 13.6 17.2 13.6 14.2Z"
        {...SHAPE}
        fill="#6fb04a"
        strokeWidth={1.1}
      />
    </g>
  ),
  tradle: () => (
    <g {...LINE}>
      <rect x={4.5} y={13} width={4} height={6.5} rx={0.8} fill={CREAM} />
      <rect x={10} y={9} width={4} height={10.5} rx={0.8} fill={GOLD} />
      <rect x={15.5} y={4.5} width={4} height={15} rx={0.8} fill="#e8746a" />
      <path d="M3 19.5H21" fill="none" />
    </g>
  ),
};

/** Glyphs for custom games (ids in shared/types GLYPHS). */
export const CUSTOM_GLYPHS: Record<GlyphId, () => ReactElement> = {
  star: () => <path d={starPath(12, 12.8, 8.8, 3.8, 5)} {...SHAPE} />,
  heart: () => (
    <path
      d="M12 20C5 15 3.5 11.5 3.5 8.8C3.5 6 5.6 4 8 4C9.8 4 11.2 5 12 6.5C12.8 5 14.2 4 16 4C18.4 4 20.5 6 20.5 8.8C20.5 11.5 19 15 12 20Z"
      {...SHAPE}
    />
  ),
  bolt: () => <path d="M13.5 2.5L5.5 13.5H11L9.5 21.5L18.5 9.8H12.8Z" {...SHAPE} />,
  music: () => (
    <g>
      <path d="M12 16.5V3.8" {...LINE} strokeWidth={1.8} />
      <path d="M12 3.8C13.5 6.6 18.2 7 17.2 12.2C16.4 10 14.2 9.4 12 9.4Z" {...SHAPE} />
      <ellipse cx={9.2} cy={17.2} rx={3.6} ry={2.8} transform="rotate(-20 9.2 17.2)" {...SHAPE} />
    </g>
  ),
  ball: () => (
    <g>
      <circle cx={12} cy={12} r={8.2} {...SHAPE} />
      <path
        d="M12 3.8V20.2M3.8 12H20.2M6.4 6.2C9 9 9 15 6.4 17.8M17.6 6.2C15 9 15 15 17.6 17.8"
        {...DETAIL}
      />
    </g>
  ),
  knight: () => (
    <g>
      <path
        d="M8.5 18C8.5 14.5 10.8 12.8 11.2 11L8.6 12.2L6 11C5.4 10.2 5.5 9.2 6.2 8.6L10.2 5L10.4 3L12.2 4.4C16 4.6 17.8 8 17.6 11.5C17.4 14.5 16.4 16 16.6 18Z"
        {...SHAPE}
      />
      <rect x={6} y={18} width={12} height={3} rx={1} {...SHAPE} />
      <circle cx={11.6} cy={7.6} r={0.9} fill={INK} />
    </g>
  ),
  puzzle: () => (
    <path
      d="M4.5 8H8.8C8.3 6.8 8.4 4.4 10.7 4.4C13 4.4 13.1 6.8 12.6 8H16.5V11.6C17.7 11.1 20 11.2 20 13.5C20 15.8 17.7 15.9 16.5 15.4V19.5H4.5Z"
      {...SHAPE}
    />
  ),
  globe: () => (
    <g>
      <circle cx={12} cy={12} r={8.2} {...SHAPE} />
      <ellipse cx={12} cy={12} rx={3.6} ry={8.2} {...DETAIL} />
      <path d="M3.8 12H20.2M5 7.8H19M5 16.2H19" {...DETAIL} />
    </g>
  ),
  book: () => (
    <g>
      <path d="M12 6.5C9.5 5 6.5 4.8 3.5 5.5V18.5C6.5 17.8 9.5 18 12 19.5Z" {...SHAPE} />
      <path d="M12 6.5C14.5 5 17.5 4.8 20.5 5.5V18.5C17.5 17.8 14.5 18 12 19.5Z" {...SHAPE} />
      <path d="M6 9C7.6 8.8 9 9 10 9.6M14 9.6C15 9 16.4 8.8 18 9" {...DETAIL} />
    </g>
  ),
  film: () => (
    <g>
      <rect x={4} y={10} width={16} height={10} rx={1.5} {...SHAPE} />
      <path d="M4 6.6L18.4 3.6L19.2 7L4.8 10Z" {...SHAPE} fill={INK} />
      <path
        d="M7.8 5.8L9.6 8.8M12.2 4.9L14 7.9M16.4 4L18.2 7"
        {...LINE}
        stroke={CREAM}
        strokeWidth={1.3}
      />
    </g>
  ),
  flag: () => (
    <g>
      <path d="M6 21V3.2" {...LINE} strokeWidth={1.9} />
      <path
        d="M6.6 4C9.6 2.8 12 5.6 15 4.4C16.5 3.8 18 3.6 19.2 4V12.6C16 11.4 13.5 14 10 12.8C8.6 12.3 7.6 12.3 6.6 12.6Z"
        {...SHAPE}
      />
    </g>
  ),
  controller: () => (
    <g>
      <path
        d="M7.5 7.5H16.5C19.5 7.5 21 10.5 21.2 14C21.4 17 19.5 18.5 17.8 17.2L15.5 15H8.5L6.2 17.2C4.5 18.5 2.6 17 2.8 14C3 10.5 4.5 7.5 7.5 7.5Z"
        {...SHAPE}
      />
      <path d="M7.8 9.8V13.4M6 11.6H9.6" {...LINE} strokeWidth={1.4} />
      <circle cx={15.6} cy={10.4} r={1.1} fill={INK} />
      <circle cx={17.6} cy={12.6} r={1.1} fill={INK} />
    </g>
  ),
  crown: () => (
    <g>
      <path d="M4 17L3 7.5L8 11.5L12 4.8L16 11.5L21 7.5L20 17Z" {...SHAPE} />
      <rect x={4} y={17} width={16} height={3} rx={1} {...SHAPE} fill={GOLD} />
    </g>
  ),
  dice: () => (
    <g>
      <rect x={4.2} y={4.2} width={15.6} height={15.6} rx={3.2} {...SHAPE} />
      <g fill={INK}>
        {[
          [8.4, 8.4],
          [15.6, 8.4],
          [12, 12],
          [8.4, 15.6],
          [15.6, 15.6],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.4} />
        ))}
      </g>
    </g>
  ),
  leaf: () => (
    <g>
      <path d="M5 19C4 11 9 4.5 19.5 4.5C19.5 14 14 19.5 6.5 19Z" {...SHAPE} />
      <path d="M5.5 18.5C9 14 12 11 16 8" {...DETAIL} />
    </g>
  ),
  rocket: () => (
    <g>
      <path d="M10 15.5H14C14 18 12 20.8 12 20.8S10 18 10 15.5Z" {...LINE} fill={GOLD} />
      <path d="M8.4 11.5L5.5 14.8V18L8.7 15.6Z" {...SHAPE} />
      <path d="M15.6 11.5L18.5 14.8V18L15.3 15.6Z" {...SHAPE} />
      <path d="M12 2.8C15.5 5.5 16.5 10 15.6 15.6H8.4C7.5 10 8.5 5.5 12 2.8Z" {...SHAPE} />
      <circle cx={12} cy={9.4} r={1.9} {...LINE} fill={SKY} strokeWidth={1.2} />
    </g>
  ),
  brain: () => (
    <g>
      <path
        d="M12 5.2C10.8 3.8 8 3.8 7.2 5.8C5 5.6 3.6 7.6 4.4 9.6C2.8 10.8 3 13.6 4.8 14.4C4.4 16.8 6.6 18.6 8.6 17.8C9.4 19.6 11.2 19.8 12 18.8C12.8 19.8 14.6 19.6 15.4 17.8C17.4 18.6 19.6 16.8 19.2 14.4C21 13.6 21.2 10.8 19.6 9.6C20.4 7.6 19 5.6 16.8 5.8C16 3.8 13.2 3.8 12 5.2Z"
        {...SHAPE}
      />
      <path
        d="M12 5.2V18.8M8 9C9.4 9 10 10 10 11.2M16 9C14.6 9 14 10 14 11.2M7.4 14.2C8.4 13.2 9.8 13.6 10 14.8M16.6 14.2C15.6 13.2 14.2 13.6 14 14.8"
        {...DETAIL}
      />
    </g>
  ),
  pencil: () => (
    <g>
      <path
        d="M4 20L5 15.5L15.8 4.7C16.6 3.9 17.8 3.9 18.6 4.7L19.3 5.4C20.1 6.2 20.1 7.4 19.3 8.2L8.5 19Z"
        {...SHAPE}
      />
      <path d="M5 15.5L8.5 19M14.2 6.3L17.7 9.8" {...DETAIL} />
      <path d="M4 20L4.6 17.4L6.6 19.4Z" fill={INK} />
    </g>
  ),
  camera: () => (
    <g>
      <path d="M8 7.8L9.6 5H14.4L16 7.8" {...SHAPE} />
      <rect x={3} y={7.5} width={18} height={12} rx={2.5} {...SHAPE} />
      <circle cx={12} cy={13.5} r={3.6} {...LINE} fill={SKY} />
      <rect x={16.6} y={9.4} width={2.2} height={1.4} rx={0.4} fill={INK} />
    </g>
  ),
  pin: () => (
    <g>
      <path d={PIN} {...SHAPE} />
      <circle cx={12} cy={9.8} r={2.3} fill={INK} />
    </g>
  ),
  clock: () => (
    <g>
      <circle cx={12} cy={12} r={8.5} {...SHAPE} />
      <path d="M12 6.8V12L15.6 14.2" {...LINE} fill="none" strokeWidth={1.7} />
      <g fill={INK}>
        <circle cx={12} cy={4.9} r={0.7} />
        <circle cx={19.1} cy={12} r={0.7} />
        <circle cx={12} cy={19.1} r={0.7} />
        <circle cx={4.9} cy={12} r={0.7} />
      </g>
    </g>
  ),
  trophy: () => (
    <g>
      <path
        d="M7.2 5.8H4.6C4.6 9 5.6 10.6 7.6 10.9M16.8 5.8H19.4C19.4 9 18.4 10.6 16.4 10.9"
        {...LINE}
        fill="none"
      />
      <path d="M7 4H17V8.5C17 12 14.8 14 12 14C9.2 14 7 12 7 8.5Z" {...SHAPE} fill={GOLD} />
      <rect x={10.8} y={14} width={2.4} height={3} {...SHAPE} fill={GOLD} />
      <rect x={7.5} y={17} width={9} height={3} rx={1} {...SHAPE} />
    </g>
  ),
  cat: () => (
    <g>
      <path
        d="M5 9L5.5 3.5L9.5 7C11 6.6 13 6.6 14.5 7L18.5 3.5L19 9C20 10.5 20.3 12 20 13.5C19.3 17.5 15.8 20 12 20C8.2 20 4.7 17.5 4 13.5C3.7 12 4 10.5 5 9Z"
        {...SHAPE}
      />
      <ellipse cx={9} cy={12.6} rx={1.1} ry={1.4} fill={INK} />
      <ellipse cx={15} cy={12.6} rx={1.1} ry={1.4} fill={INK} />
      <path d="M11 15.2H13L12 16.4Z" {...LINE} fill={INK} strokeWidth={0.8} />
    </g>
  ),
  sparkle: () => (
    <g>
      <path d={starPath(10.5, 13, 8.2, 2.3, 4)} {...SHAPE} />
      <path d={starPath(18, 5.6, 3.4, 1, 4)} {...SHAPE} strokeWidth={1.2} />
    </g>
  ),
};

/** Human names for the glyph picker. */
export const GLYPH_LABELS: Record<GlyphId, string> = {
  star: 'Star',
  heart: 'Heart',
  bolt: 'Lightning bolt',
  music: 'Music note',
  ball: 'Ball',
  knight: 'Chess knight',
  puzzle: 'Puzzle piece',
  globe: 'Globe',
  book: 'Book',
  film: 'Clapperboard',
  flag: 'Flag',
  controller: 'Game controller',
  crown: 'Crown',
  dice: 'Dice',
  leaf: 'Leaf',
  rocket: 'Rocket',
  brain: 'Brain',
  pencil: 'Pencil',
  camera: 'Camera',
  pin: 'Map pin',
  clock: 'Clock',
  trophy: 'Trophy',
  cat: 'Cat',
  sparkle: 'Sparkle',
};
