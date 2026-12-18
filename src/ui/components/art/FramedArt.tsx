import { INK } from './ink';

export function FramedArt() {
  const holes = [16, 30, 44, 58, 72];
  return (
    <g transform="rotate(-5 50 50)">
      <rect
        x={8}
        y={16}
        width={84}
        height={68}
        rx={4}
        fill="#2b2b2b"
        stroke={INK}
        strokeWidth={3}
      />
      {holes.map((x) => (
        <g key={x} fill="#f7efdc">
          <rect x={x} y={20} width={8} height={6} rx={1.5} />
          <rect x={x} y={74} width={8} height={6} rx={1.5} />
        </g>
      ))}
      <rect x={14} y={30} width={72} height={40} fill="#8fd0ee" stroke={INK} strokeWidth={2.4} />
      <circle cx={70} cy={40} r={6} fill="#f0b429" stroke={INK} strokeWidth={2} />
      <path
        d="M14 70L34 46L46 58L58 44L86 70Z"
        fill="#5f9a3a"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M18 34H40" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}
