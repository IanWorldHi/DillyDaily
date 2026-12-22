// A simple dodging bot for long simulated runs in tests (not shipped: only tests import it).
// It steers away from nearby bullets (where they will be shortly), lines up under the nearest
// enemy otherwise, focuses in crowds and during the boss, and bombs when boxed in.

import { findBoss } from '../boss';
import { WORLD_W, at, type GameState, type Input } from '../engine';

/** Fills `out` with the bot's input for this frame and returns it. */
export function botInput(state: GameState, out: Input): Input {
  const p = state.player;
  let ax = 0;
  let ay = 0;
  let near = 0;
  const bullets = state.bullets;
  for (let i = 0; i < bullets.n; i++) {
    const b = at(bullets, i);
    // Where the bullet will be shortly.
    const bx = b.x + b.vx * 0.12;
    const by = b.y + b.vy * 0.12;
    const dx = p.x - bx;
    const dy = p.y - by;
    const d2 = dx * dx + dy * dy;
    if (d2 > 60 * 60) continue;
    const d = Math.sqrt(d2) || 1;
    const w = 1 / Math.max(d2, 16);
    ax += (dx / d) * w;
    ay += (dy / d) * w;
    if (d < 26) near++;
  }
  const enemies = state.enemies;
  let tx = WORLD_W / 2;
  let best = Infinity;
  for (let i = 0; i < enemies.n; i++) {
    const e = at(enemies, i);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 70 * 70) {
      const d = Math.sqrt(d2) || 1;
      ax += (dx / d) * 0.004;
      ay += (dy / d) * 0.004;
    }
    if (e.y > 0 && Math.abs(dx) < best) {
      best = Math.abs(dx);
      tx = e.x;
    }
  }
  const danger = Math.hypot(ax, ay);
  out.pointer = false;
  out.bomb = state.wild >= 100 && near >= 4;
  out.focus = near >= 2 || findBoss(state) !== null;
  if (danger > 0.0015) {
    out.moveX = ax / danger;
    out.moveY = ay / danger;
    // Don't get pinned against the bottom edge.
    if (p.y > 350 && out.moveY > 0) out.moveY = -0.3;
  } else {
    out.moveX = Math.abs(tx - p.x) > 4 ? Math.sign(tx - p.x) : 0;
    out.moveY = Math.abs(320 - p.y) > 6 ? Math.sign(320 - p.y) * 0.5 : 0;
  }
  return out;
}
