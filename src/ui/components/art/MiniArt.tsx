import { INK } from './ink';

const BLACK = new Set(['0,0', '4,4', '0,4']);

export function MiniArt() {
  const cells = [];
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      const key = `${r},${c}`;
      const fill = BLACK.has(key) ? INK : r === 2 ? (c === 1 ? '#ffda00' : '#a7d8ff') : '#fffdf6';
      cells.push(
        <rect key={key} x={10 + c * 14} y={10 + r * 14} width={14} height={14} fill={fill} />,
      );
    }
  }
  return (
    <g>
      <g stroke={INK} strokeWidth={1.4}>
        {cells}
      </g>
      <rect x={10} y={10} width={70} height={70} fill="none" stroke={INK} strokeWidth={3} rx={2} />
      <g transform="rotate(40 74 70)">
        <rect
          x={68}
          y={40}
          width={12}
          height={40}
          rx={2}
          fill="#f0b429"
          stroke={INK}
          strokeWidth={2.6}
        />
        <rect
          x={68}
          y={34}
          width={12}
          height={8}
          rx={2}
          fill="#e88a7a"
          stroke={INK}
          strokeWidth={2.4}
        />
        <path
          d="M68 80L74 92L80 80Z"
          fill="#f3d9b1"
          stroke={INK}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
        <path d="M71 44V76" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      </g>
    </g>
  );
}
