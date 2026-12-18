import { INK } from './ink';

export function TimeGuessrArt() {
  return (
    <g>
      <rect x={26} y={20} width={6} height={60} fill="#b5733a" stroke={INK} strokeWidth={2.4} />
      <rect x={68} y={20} width={6} height={60} fill="#b5733a" stroke={INK} strokeWidth={2.4} />
      <path
        d="M36 22C36 40 47 45 50 50C53 45 64 40 64 22Z"
        fill="#dbeef2"
        stroke={INK}
        strokeWidth={2.6}
      />
      <path
        d="M36 78C36 60 47 55 50 50C53 55 64 60 64 78Z"
        fill="#dbeef2"
        stroke={INK}
        strokeWidth={2.6}
      />
      <path d="M40 30C42 40 48 44 50 48C52 44 58 40 60 30Z" fill="#f0b429" />
      <path d="M38 78C42 66 58 66 62 78Z" fill="#f0b429" stroke={INK} strokeWidth={1.6} />
      <path d="M50 48V68" stroke="#f0b429" strokeWidth={2.4} />
      <path
        d="M40 26C40 32 42 36 44 38"
        stroke="#fff"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x={18}
        y={10}
        width={64}
        height={12}
        rx={4}
        fill="#d08a4a"
        stroke={INK}
        strokeWidth={2.8}
      />
      <rect
        x={18}
        y={78}
        width={64}
        height={12}
        rx={4}
        fill="#d08a4a"
        stroke={INK}
        strokeWidth={2.8}
      />
      <path d="M24 14h50M24 82h50" stroke="#f0b88a" strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}
