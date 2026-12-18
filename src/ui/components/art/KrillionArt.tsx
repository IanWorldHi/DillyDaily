import { INK } from './ink';

const BODY = 'M72 30C52 16 22 24 20 48C18 70 38 82 60 76';

export function KrillionArt() {
  return (
    <g>
      <path d={BODY} stroke={INK} strokeWidth={22} strokeLinecap="round" fill="none" />
      <path d={BODY} stroke="#e8775a" strokeWidth={16} strokeLinecap="round" fill="none" />
      <path
        d="M68 27C52 19 30 24 26 44"
        stroke="#f4a185"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
      <g stroke={INK} strokeWidth={2.4} strokeLinecap="round">
        <path d="M50 19l2 15" />
        <path d="M36 24l6 12" />
        <path d="M25 35l10 8" />
        <path d="M20 50l12 0" />
        <path d="M24 64l11-6" />
        <path d="M36 74l7-10" />
        <path d="M50 78l2-11" />
      </g>
      <g stroke={INK} strokeWidth={2.2} strokeLinecap="round">
        <path d="M40 63l4 12" />
        <path d="M47 60l3 13" />
        <path d="M33 58l2 13" />
      </g>
      <path
        d="M60 76l14-6l-4 10l10 4l-18 2Z"
        fill="#e8775a"
        stroke={INK}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <circle cx={74} cy={30} r={11} fill="#e8775a" stroke={INK} strokeWidth={3} />
      <circle cx={77} cy={28} r={3.6} fill={INK} />
      <circle cx={78} cy={26.8} r={1.1} fill="#fff" />
      <path
        d="M80 22C88 10 92 8 98 6M78 20C82 6 86 3 92 1"
        stroke={INK}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}
