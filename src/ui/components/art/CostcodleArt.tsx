import { CREAM, INK } from './ink';

export function CostcodleArt() {
  return (
    <g>
      <path
        d="M30 14C20 6 10 12 14 22"
        stroke={INK}
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
      <g transform="rotate(18 52 52)">
        <path
          d="M30 22H78C82 22 84 24 84 28V80C84 84 82 86 78 86H30L18 54Z"
          fill="#d3443c"
          stroke={INK}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <circle cx={32} cy={54} r={5} fill={CREAM} stroke={INK} strokeWidth={2.4} />
        <text
          x={62}
          y={66}
          textAnchor="middle"
          fontFamily="'Lilita One'"
          fontSize={30}
          fill={CREAM}
          stroke={INK}
          strokeWidth={1.2}
          paintOrder="stroke"
        >
          $
        </text>
        <path d="M42 28H76" stroke="#f08a80" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  );
}
