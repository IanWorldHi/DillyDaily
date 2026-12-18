import { INK } from './ink';

export function BandleArt() {
  return (
    <g>
      <path
        d="M38 26L80 16V30L38 40Z"
        fill="#9b59b6"
        stroke={INK}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <rect x={35} y={30} width={5} height={46} fill={INK} />
      <rect x={77} y={20} width={5} height={46} fill={INK} />
      <ellipse
        cx={30}
        cy={76}
        rx={11}
        ry={8.5}
        transform="rotate(-20 30 76)"
        fill="#9b59b6"
        stroke={INK}
        strokeWidth={3}
      />
      <ellipse
        cx={72}
        cy={66}
        rx={11}
        ry={8.5}
        transform="rotate(-20 72 66)"
        fill="#9b59b6"
        stroke={INK}
        strokeWidth={3}
      />
      <path
        d="M24 72C26 69 29 68 32 68"
        stroke="#d7b2e6"
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14 30C10 36 10 44 14 50M20 34C18 38 18 42 20 46"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}
