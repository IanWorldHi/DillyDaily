import { CREAM, INK } from './ink';

export function WorldleArt() {
  return (
    <g>
      <path
        d="M22 30L34 22L46 26L54 18L66 24L64 36L72 44L66 56L58 58L54 70L42 74L36 64L26 62L20 50L26 42Z"
        fill="#3b4652"
        stroke={INK}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <path d="M30 30L40 26" stroke="#7d8a96" strokeWidth={3} strokeLinecap="round" />
      <circle cx={74} cy={74} r={16} fill={CREAM} stroke={INK} strokeWidth={3} />
      <path
        d="M74 60L78 74L74 72L70 74Z"
        fill="#d8402f"
        stroke={INK}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path
        d="M74 88L78 74L74 76L70 74Z"
        fill="#fffdf6"
        stroke={INK}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <circle cx={74} cy={74} r={2} fill={INK} />
    </g>
  );
}
