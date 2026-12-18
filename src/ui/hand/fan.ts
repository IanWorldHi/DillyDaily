// Where each card sits in the fanned hand. Pure so it can be tested for every hand size.

export const CARD_W = 112;
export const CARD_H = 156;

export interface CardPose {
  /** Left edge in px, inside a strip `contentWidth` wide. */
  x: number;
  /** Drop below the top of the fan arc, px. */
  y: number;
  rotate: number;
}

export interface FanLayout {
  poses: CardPose[];
  scale: number;
  contentWidth: number;
  /** True when the cards don't fit and the strip scrolls sideways. */
  scrolls: boolean;
  /** How far a tilted end card's top corner swings past its box, px (cards pivot on their bottom centre). */
  overhang: number;
}

const EDGE = 6;
// Narrowest visible strip of a covered card: enough for its corner label and a click target.
const MIN_STEP = 36;

export function fanLayout(count: number, width: number): FanLayout {
  if (count <= 0) return { poses: [], scale: 1, contentWidth: width, scrolls: false, overhang: 0 };
  const scale = count <= 4 ? 1 : count <= 7 ? 0.85 : 0.8;
  const cardW = CARD_W * scale;
  const cardH = CARD_H * scale;
  const maxStep = cardW * 0.72;

  const fitsWith = (spread: number) => {
    const overhang = Math.ceil(cardH * Math.sin(((spread / 2) * Math.PI) / 180));
    const pad = EDGE + overhang;
    const available = width - pad * 2;
    const step = count > 1 ? Math.min(maxStep, (available - cardW) / (count - 1)) : 0;
    return { overhang, pad, available, step };
  };

  // A fan when it fits; nearly flat when scrolling, so far-away cards stay level.
  const fanSpread = Math.min(14, 4 * (count - 1));
  const fan = fitsWith(fanSpread);
  const scrolls = count > 1 && fan.step < MIN_STEP;
  const spread = scrolls ? 4 : fanSpread;
  const { overhang, pad, available } = scrolls ? fitsWith(spread) : fan;
  const step = scrolls ? MIN_STEP : fan.step;
  const used = cardW + step * (count - 1);
  const contentWidth = scrolls ? used + pad * 2 : width;
  const left = scrolls ? pad : pad + (available - used) / 2;
  const arc = scrolls ? 3 : spread * 0.8;

  const poses = Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // -1 .. 1 across the hand
    return {
      x: Math.round(left + i * step),
      y: Math.round(t * t * arc),
      rotate: Math.round(t * (spread / 2) * 10) / 10,
    };
  });
  return { poses, scale, contentWidth: Math.ceil(contentWidth), scrolls, overhang };
}
