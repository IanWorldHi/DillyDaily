import { INK } from './ink';

export function TradleArt() {
  return (
    <g>
      <rect
        x={14}
        y={52}
        width={56}
        height={36}
        rx={3}
        fill="#c58a4a"
        stroke={INK}
        strokeWidth={3}
      />
      <path d="M14 64H70M14 76H70" stroke={INK} strokeWidth={2} />
      <path d="M18 56L66 84M66 56L18 84" stroke="#8a5a2b" strokeWidth={2.4} />
      <path d="M18 57H40" stroke="#e6b47e" strokeWidth={2.4} strokeLinecap="round" />
      <g stroke={INK} strokeWidth={2.6}>
        <rect x={56} y={30} width={10} height={20} fill="#1f8a5b" />
        <rect x={70} y={18} width={10} height={32} fill="#1f8a5b" />
        <rect x={84} y={8} width={10} height={42} fill="#f0b429" />
      </g>
      <path d="M52 50H96" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}
