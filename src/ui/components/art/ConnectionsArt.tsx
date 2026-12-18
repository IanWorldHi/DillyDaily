import { INK } from './ink';

const GROUPS = ['#f9df6d', '#a0c35a', '#b0c4ef', '#ba81c5'];

export function ConnectionsArt() {
  return (
    <g transform="rotate(-4 50 50)">
      {GROUPS.map((fill, r) =>
        [0, 1, 2, 3].map((c) => (
          <rect
            key={`${r}${c}`}
            x={10 + c * 21}
            y={10 + r * 21}
            width={18}
            height={18}
            rx={3}
            fill={fill}
            stroke={INK}
            strokeWidth={2.4}
          />
        )),
      )}
      <g fill="#fff" opacity={0.45}>
        {[0, 1, 2, 3].map((c) => (
          <rect key={c} x={13 + c * 21} y={13} width={12} height={3.5} rx={1.75} />
        ))}
      </g>
    </g>
  );
}
