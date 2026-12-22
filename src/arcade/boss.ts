// The Dealer: the boss every fourth wave. Three phases chosen by remaining HP:
//   0 Fan      sways and throws arcs of cards (every third arc aimed, after a telegraph);
//   1 Shuffle  two counter-rotating spirals that pause and reverse, like a riffle shuffle;
//   2 Deal     card walls with a guaranteed gap, plus telegraphed aimed streams.
// Each loop (boss beaten) raises its HP, bullet speed and density.

import { spawnEnemy } from './enemies';
import { fan, radial, spiral, wall } from './patterns';
import {
  TELEGRAPH_S,
  WORLD_W,
  angleToPlayer,
  at,
  convertBullets,
  easeOut,
  emit,
  fireBullet,
  random,
  ring,
  type Enemy,
  type GameState,
} from './world';

export const BOSS_Y = 86;
export const PHASE_SHIELD_S = 1.4;
const ENTRY_S = 2.2;
export const PHASE_NAMES = ['Fan', 'Shuffle', 'Deal'] as const;

export function spawnBoss(state: GameState): Enemy | null {
  const e = spawnEnemy(state, 'boss', 'single', WORLD_W / 2, -70, WORLD_W / 2, BOSS_Y, 0);
  if (!e) return null;
  e.value = 5000 * (state.loop + 1);
  e.shield = 99;
  emit(state, 'boss');
  return e;
}

/** Phase for the boss's remaining HP. */
export function phaseFor(hp: number, maxHp: number): number {
  if (hp > (maxHp * 2) / 3) return 0;
  if (hp > maxHp / 3) return 1;
  return 2;
}

export function findBoss(state: GameState): Enemy | null {
  const pool = state.enemies;
  for (let i = 0; i < pool.n; i++) if (at(pool, i).kind === 'boss') return at(pool, i);
  return null;
}

function speed(state: GameState, base: number): number {
  return base * (1 + 0.12 * state.loop);
}

export function updateBoss(state: GameState, e: Enemy, dt: number): void {
  e.age += dt;
  e.timer += dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;
  if (e.mode === 0) {
    e.y = -70 + (BOSS_Y + 70) * easeOut(e.timer / ENTRY_S);
    if (e.timer >= ENTRY_S) {
      e.mode = 1;
      e.shield = 0;
      startPhase(e, 0);
    }
    return;
  }

  const want = phaseFor(e.hp, e.maxHp);
  if (want > e.phase) {
    startPhase(e, want);
    e.shield = PHASE_SHIELD_S;
    convertBullets(state, e.x, e.y, 9999, true);
    ring(state, e.x, e.y, 60, 3);
    state.flash = Math.max(state.flash, 0.6);
    state.shake = Math.max(state.shake, 6);
    emit(state, 'phase');
  }
  if (e.shield > 0) {
    e.shield = Math.max(0, e.shield - dt);
    return;
  }
  if (e.phase === 0) fanPhase(state, e, dt);
  else if (e.phase === 1) shufflePhase(state, e, dt);
  else dealPhase(state, e, dt);
}

function startPhase(e: Enemy, phase: number): void {
  e.phase = phase;
  e.timer = 0;
  e.count = 0;
  e.fire = 0.6;
  e.warn = 0;
  e.spin = 0;
  e.spin2 = Math.PI / 2;
  e.aux = 0.8;
  e.dir = 1;
  e.vx = 0;
}

function fanPhase(state: GameState, e: Enemy, dt: number): void {
  e.x = WORLD_W / 2 + Math.sin(e.timer * 0.7) * 72;
  e.y = BOSS_Y + Math.sin(e.timer * 1.4) * 6;
  // A slow rotating drizzle of chips under the card fans.
  e.spin -= dt;
  if (e.spin <= 0) {
    e.spin += Math.max(0.45, 0.7 - 0.08 * state.loop);
    radial(state, e.x, e.y, 16 + 2 * state.loop, e.timer * 0.9, speed(state, 58), 'chip', 2, 4);
  }
  if (e.warn > 0) {
    e.aim = angleToPlayer(state, e.x, e.y);
    e.warn -= dt;
    if (e.warn > 0) return;
    e.warn = 0;
    const n = 7 + state.loop;
    fan(state, e.x, e.y + 24, e.aim, 0.9, n, speed(state, 118), 'card', 0, 5, true);
    e.count++;
    e.fire = Math.max(0.8, 1.2 - 0.1 * state.loop);
    return;
  }
  e.fire -= dt;
  if (e.fire > 0) return;
  if (e.count % 3 === 2) {
    e.warn = TELEGRAPH_S + 0.1;
    return;
  }
  const n = 13 + 2 * state.loop;
  const spread = 2.0;
  const nudge = (e.count % 2 === 0 ? 0.5 : -0.5) * (spread / (n - 1));
  fan(state, e.x, e.y + 24, Math.PI / 2 + nudge, spread, n, speed(state, 92), 'card', 1, 5);
  e.count++;
  e.fire = Math.max(0.7, 1.0 - 0.1 * state.loop);
}

function shufflePhase(state: GameState, e: Enemy, dt: number): void {
  e.x += (WORLD_W / 2 - e.x) * Math.min(1, dt * 2);
  e.y = BOSS_Y + 4 + Math.sin(e.timer * 1.1) * 5;
  // e.vx counts the shuffle pause: the spirals stop briefly and reverse.
  const cycle = e.timer % 4.6;
  if (cycle > 3.7) {
    if (e.vx === 0) {
      e.vx = 1;
      e.dir = -e.dir;
    }
    return;
  }
  e.vx = 0;
  e.spin += e.dir * 1.65 * dt;
  e.spin2 -= e.dir * 1.3 * dt;
  e.fire -= dt;
  if (e.fire > 0) return;
  e.fire += Math.max(0.06, 0.085 - 0.01 * state.loop);
  const arms = state.loop >= 1 ? 3 : 2;
  spiral(state, e.x - 16, e.y + 10, e.spin, arms, speed(state, 88), 'chip', 0, 4.5);
  spiral(state, e.x + 16, e.y + 10, e.spin2, arms, speed(state, 70), 'chip', 1, 4.5);
}

function dealPhase(state: GameState, e: Enemy, dt: number): void {
  e.x += (state.player.x - e.x) * Math.min(1, dt * 0.6);
  e.y = BOSS_Y - 6 + Math.sin(e.timer * 1.7) * 4;
  const period = Math.max(2.2, 3 - 0.2 * state.loop);

  // Both gloves keep dealing cards that curve in towards the middle.
  e.aux -= dt;
  if (e.aux <= 0) {
    e.aux += Math.max(0.4, 0.55 - 0.05 * state.loop);
    for (let s = -1; s <= 1; s += 2) {
      const gx = e.x + s * 36;
      const base = Math.PI / 2 + s * 0.55;
      for (let k = -1; k <= 1; k++) {
        const a = base + k * 0.22;
        fireBullet(state, gx, e.y + 16, a, speed(state, 82), 'card', 1, 4.5, false, 0, -s * 0.45);
      }
    }
  }

  // Card walls on a fixed beat; the gap always moves so the player has to travel.
  e.fire -= dt;
  if (e.fire <= 0) {
    e.fire += period;
    let gapX = 50 + random(state) * (WORLD_W - 100);
    if (Math.abs(gapX - e.spin2) < 60) gapX = gapX < WORLD_W / 2 ? gapX + 90 : gapX - 90;
    e.spin2 = wall(state, e.y + 34, gapX, speed(state, 66), 0, 5.5);
    e.count = 0;
    e.spin = period * 0.45; // time until the aimed stream's telegraph
  }

  if (e.spin > 0) {
    e.spin -= dt;
    if (e.spin <= 0) e.warn = TELEGRAPH_S + 0.1;
    return;
  }
  if (e.warn > 0) {
    e.aim = angleToPlayer(state, e.x, e.y);
    e.warn -= dt;
    if (e.warn <= 0) {
      e.warn = 0;
      e.vx = 0; // stream clock
      e.count = 7 + 2 * state.loop; // bullets left in the stream
    }
    return;
  }
  if (e.count > 0) {
    e.vx -= dt;
    if (e.vx <= 0) {
      fireBullet(state, e.x, e.y + 26, e.aim, speed(state, 170), 'card', 2, 5, true);
      e.count--;
      e.vx = 0.06;
    }
  }
}
