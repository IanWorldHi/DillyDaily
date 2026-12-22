// Bullet pattern generators. Each one only spawns bullets through fireBullet, so the bullet cap,
// the speed cap and the never-on-the-player rule apply to every pattern.

import { WORLD_W, fireBullet, type BulletShape, type GameState, type Tint } from './world';

const TAU = Math.PI * 2;

/** A full ring of `count` bullets, rotated by `offset`. */
export function radial(
  state: GameState,
  x: number,
  y: number,
  count: number,
  offset: number,
  speed: number,
  shape: BulletShape,
  tint: Tint,
  r: number,
): void {
  const step = TAU / count;
  for (let i = 0; i < count; i++) fireBullet(state, x, y, offset + i * step, speed, shape, tint, r);
}

/** An arc of `count` bullets spread over `spread` radians around `center`. */
export function fan(
  state: GameState,
  x: number,
  y: number,
  center: number,
  spread: number,
  count: number,
  speed: number,
  shape: BulletShape,
  tint: Tint,
  r: number,
  aimed = false,
): void {
  if (count === 1) {
    fireBullet(state, x, y, center, speed, shape, tint, r, aimed);
    return;
  }
  const step = spread / (count - 1);
  const start = center - spread / 2;
  for (let i = 0; i < count; i++)
    fireBullet(state, x, y, start + i * step, speed, shape, tint, r, aimed);
}

/** One emission of a rotating spiral with `arms` evenly spaced arms. */
export function spiral(
  state: GameState,
  x: number,
  y: number,
  angle: number,
  arms: number,
  speed: number,
  shape: BulletShape,
  tint: Tint,
  r: number,
  curve = 0,
): void {
  const step = TAU / arms;
  for (let i = 0; i < arms; i++)
    fireBullet(state, x, y, angle + i * step, speed, shape, tint, r, false, 0, curve);
}

export const WALL_SPACING = 22;
/** Width of the hole every card wall leaves: always wide enough for the whole ship. */
export const WALL_GAP = 72;

/**
 * A falling row of cards across the whole table with one guaranteed gap centred on `gapX`.
 * Returns the gap's centre (clamped so the gap is fully on the table).
 */
export function wall(
  state: GameState,
  y: number,
  gapX: number,
  speed: number,
  tint: Tint,
  r: number,
): number {
  const half = WALL_GAP / 2;
  const center = Math.max(half + 6, Math.min(WORLD_W - half - 6, gapX));
  for (let x = 8; x <= WORLD_W - 8; x += WALL_SPACING) {
    if (Math.abs(x - center) < half + r) continue;
    fireBullet(state, x, y, Math.PI / 2, speed, 'card', tint, r);
  }
  return center;
}
