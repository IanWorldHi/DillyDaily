import { CREAM, INK } from './ink';

export function GeoGuessrArt() {
  return (
    <g>
      <circle cx={44} cy={56} r={30} fill="#4f8fd6" stroke={INK} strokeWidth={3} />
      <path
        d="M26 44C33 34 45 36 47 45C49 53 39 55 35 62C29 64 23 54 26 44Z"
        fill="#6fb04a"
        stroke={INK}
        strokeWidth={2.2}
      />
      <path
        d="M54 64C60 58 70 61 68 70C64 77 55 76 54 64Z"
        fill="#6fb04a"
        stroke={INK}
        strokeWidth={2.2}
      />
      <path
        d="M44 26C32 40 32 72 44 86M44 26C56 40 56 72 44 86M15 56H73"
        stroke={INK}
        strokeOpacity={0.3}
        strokeWidth={1.6}
        fill="none"
      />
      <path
        d="M24 40C28 32 36 28 42 28"
        stroke="#cfe3fa"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M72 10C82 10 88 18 86 26C84 34 74 42 72 50C70 42 60 34 58 26C56 18 62 10 72 10Z"
        fill="#d8402f"
        stroke={INK}
        strokeWidth={3}
      />
      <circle cx={72} cy={24} r={5} fill={CREAM} stroke={INK} strokeWidth={2} />
    </g>
  );
}
