import { describe, expect, it } from 'vitest';
import { CARD_W, fanLayout } from './fan';

describe('fanLayout', () => {
  it('centres a single card with no tilt', () => {
    const { poses, scrolls } = fanLayout(1, 360);
    expect(scrolls).toBe(false);
    expect(poses[0]!.rotate).toBe(0);
    expect(poses[0]!.x).toBe(Math.round((360 - CARD_W) / 2));
  });

  it.each([2, 3, 4, 5, 6, 7])('fits %i cards, tilt included, without scrolling', (n) => {
    const { poses, scale, scrolls, overhang } = fanLayout(n, 360);
    expect(scrolls).toBe(false);
    expect(poses[0]!.x - overhang).toBeGreaterThanOrEqual(0);
    expect(poses[n - 1]!.x + CARD_W * scale + overhang).toBeLessThanOrEqual(360);
  });

  it('keeps every card at least a readable strip apart, scrolling when needed', () => {
    for (let n = 2; n <= 15; n += 1) {
      const { poses, contentWidth, scale } = fanLayout(n, 360);
      for (let i = 1; i < n; i += 1)
        expect(poses[i]!.x - poses[i - 1]!.x).toBeGreaterThanOrEqual(35);
      expect(contentWidth).toBeGreaterThanOrEqual(poses[n - 1]!.x + CARD_W * scale);
    }
    expect(fanLayout(15, 360).scrolls).toBe(true);
  });

  it('tilts symmetrically', () => {
    const { poses } = fanLayout(5, 360);
    expect(poses[0]!.rotate).toBe(-poses[4]!.rotate);
    expect(poses[2]!.rotate).toBe(0);
  });
});
