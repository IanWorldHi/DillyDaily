import { CREAM, INK } from './ink';

const GREY = '#8f8a7a';
const YELLOW = '#f0b429';
const GREEN = '#5f9a3a';
const ROWS = [
  [GREY, YELLOW, GREY],
  [GREEN, YELLOW, GREY],
  [GREEN, GREEN, GREEN],
];

export function WordleArt() {
  return (
    <g transform="rotate(-6 50 50)">
      <g stroke={INK} strokeWidth={2.6}>
        {ROWS.map((row, r) =>
          row.map((fill, c) => (
            <rect
              key={`${r}${c}`}
              x={12 + c * 26}
              y={10 + r * 28}
              width={24}
              height={24}
              rx={3}
              fill={fill}
            />
          )),
        )}
      </g>
      <g fill="#fff" opacity={0.35}>
        {ROWS.map((row, r) =>
          row.map((_, c) => (
            <rect key={`${r}${c}`} x={15 + c * 26} y={13 + r * 28} width={18} height={4} rx={2} />
          )),
        )}
      </g>
      <g
        fontFamily="'Lilita One'"
        fontSize={17}
        fill={CREAM}
        textAnchor="middle"
        stroke={INK}
        strokeWidth={1}
        paintOrder="stroke"
      >
        <text x={24} y={85}>
          D
        </text>
        <text x={50} y={85}>
          I
        </text>
        <text x={76} y={85}>
          L
        </text>
      </g>
    </g>
  );
}
