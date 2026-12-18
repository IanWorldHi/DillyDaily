import { INK } from './ink';

const DOTS: [number, number][] = [];
for (let r = 0; r < 5; r += 1) for (let c = 0; c < 4; c += 1) DOTS.push([20 + c * 20, 14 + r * 18]);

const BLUE_PATH = 'M20 14L40 32L40 50L20 68';
const YELLOW_PATH = 'M60 14L80 32L60 50L80 68L60 86';
const ON_BLUE = new Set(['20,14', '40,32', '40,50', '20,68']);
const ON_YELLOW = new Set(['60,14', '80,32', '60,50', '80,68', '60,86']);

export function StrandsArt() {
  return (
    <g>
      {[BLUE_PATH, YELLOW_PATH].map((d) => (
        <path
          key={d}
          d={d}
          stroke={INK}
          strokeWidth={13}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
      <path
        d={BLUE_PATH}
        stroke="#aedfee"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={YELLOW_PATH}
        stroke="#f8cd05"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {DOTS.map(([x, y]) => {
        const key = `${x},${y}`;
        const fill = ON_BLUE.has(key) ? '#aedfee' : ON_YELLOW.has(key) ? '#f8cd05' : '#efe8d6';
        return <circle key={key} cx={x} cy={y} r={7} fill={fill} stroke={INK} strokeWidth={2.4} />;
      })}
      <circle cx={18} cy={12} r={2} fill="#fff" />
    </g>
  );
}
