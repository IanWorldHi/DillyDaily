import { INK } from './ink';

export function GlobleArt() {
  return (
    <g>
      <circle cx={50} cy={52} r={36} fill="#7fb6e6" stroke={INK} strokeWidth={3} />
      <path
        d="M24 38C32 28 44 30 46 40C48 48 38 52 32 58C24 58 20 48 24 38Z"
        fill="#fde68a"
        stroke={INK}
        strokeWidth={2.2}
      />
      <path
        d="M52 30C60 26 70 30 72 38C66 44 58 42 52 38Z"
        fill="#fb923c"
        stroke={INK}
        strokeWidth={2.2}
      />
      <path
        d="M56 54C64 50 76 54 76 62C72 72 62 76 56 70C52 64 52 58 56 54Z"
        fill="#dc2626"
        stroke={INK}
        strokeWidth={2.2}
      />
      <path
        d="M36 70C40 68 46 70 46 76C42 80 36 78 36 70Z"
        fill="#fdba74"
        stroke={INK}
        strokeWidth={2}
      />
      <path
        d="M26 30C32 22 40 18 48 18"
        stroke="#e3f0fb"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}
