// The four suits. Each enemy is a small state machine: enter, attack, leave.
//   Spade darts   hover, telegraph, then dive at where the player was (and fire an aimed chip).
//   Heart bloomers hover and bloom radial rings of hearts.
//   Diamond turrets slide in from a side and fire telegraphed, aimed 3-way bursts.
//   Club spinners  park and spin out rotating spirals of clubs, then reverse.

import { fan, radial, spiral } from './patterns';
import {
  TELEGRAPH_S,
  WORLD_H,
  WORLD_W,
  angleToPlayer,
  at,
  easeOut,
  release,
  take,
  type Enemy,
  type EnemyKind,
  type Formation,
  type GameState,
} from './world';

const SIZE: Record<EnemyKind, number> = { spade: 10, heart: 13, diamond: 12, club: 14, boss: 30 };
const HP: Record<EnemyKind, number> = { spade: 3, heart: 26, diamond: 28, club: 70, boss: 1500 };
export const VALUE: Record<EnemyKind, number> = {
  spade: 100,
  heart: 300,
  diamond: 400,
  club: 600,
  boss: 5000,
};

/** A blank pool slot. */
export function makeEnemy(): Enemy {
  return {
    kind: 'spade',
    formation: 'single',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 0,
    hp: 0,
    maxHp: 0,
    age: 0,
    mode: 0,
    timer: 0,
    fire: 0,
    count: 0,
    aim: 0,
    warn: 0,
    spin: 0,
    spin2: 0,
    aux: 0,
    dir: 1,
    sx: 0,
    sy: 0,
    tx: 0,
    ty: 0,
    hitFlash: 0,
    value: 0,
    shoots: false,
    diff: 0,
    phase: 0,
    shield: 0,
  };
}

export function spawnEnemy(
  state: GameState,
  kind: EnemyKind,
  formation: Formation,
  x: number,
  y: number,
  tx: number,
  ty: number,
  diff: number,
): Enemy | null {
  const e = take(state.enemies);
  if (!e) return null;
  const hpScale = kind === 'boss' ? 1 + 0.6 * state.loop : 1 + 0.22 * diff;
  e.kind = kind;
  e.formation = formation;
  e.x = x;
  e.y = y;
  e.sx = x;
  e.sy = y;
  e.tx = tx;
  e.ty = ty;
  e.vx = 0;
  e.vy = 0;
  e.r = SIZE[kind];
  e.hp = Math.round(HP[kind] * hpScale);
  e.maxHp = e.hp;
  e.age = 0;
  e.mode = 0;
  e.timer = 0;
  e.fire = 0;
  e.count = 0;
  e.aim = Math.PI / 2;
  e.warn = 0;
  e.spin = 0;
  e.spin2 = 0;
  e.aux = 0;
  e.dir = x < WORLD_W / 2 ? 1 : -1;
  e.hitFlash = 0;
  e.value = VALUE[kind];
  e.shoots = formation !== 'column';
  e.diff = diff;
  e.phase = 0;
  e.shield = 0;
  return e;
}

/** Bullet speed for a difficulty level. */
export function bulletSpeed(base: number, diff: number): number {
  return base * (1 + 0.07 * diff);
}

function nextStage(e: Enemy, mode: number): void {
  e.mode = mode;
  e.timer = 0;
  e.count = 0;
}

function glide(e: Enemy, duration: number): boolean {
  const t = easeOut(e.timer / duration);
  e.x = e.sx + (e.tx - e.sx) * t;
  e.y = e.sy + (e.ty - e.sy) * t;
  return e.timer >= duration;
}

/** Returns false when the enemy should be removed (left the table). */
function updateSpade(state: GameState, e: Enemy, dt: number): boolean {
  if (e.formation === 'column') {
    e.y += (62 + 6 * e.diff + e.age * 8) * dt;
    return e.y < WORLD_H + 20;
  }
  if (e.mode === 0) {
    if (glide(e, 0.9)) {
      nextStage(e, 1);
      e.warn = TELEGRAPH_S;
    }
    return true;
  }
  if (e.mode === 1) {
    // Hover, wobbling, while the telegraph flashes; then lock on and dive.
    e.x = e.tx + Math.sin(e.timer * 40) * 1.2;
    e.aim = angleToPlayer(state, e.x, e.y);
    e.warn = Math.max(0, TELEGRAPH_S - e.timer);
    if (e.warn > 0) return true;
    if (e.shoots) {
      const speed = bulletSpeed(88, e.diff);
      const count = e.diff >= 4 ? 5 : e.diff >= 1 ? 3 : 1;
      fan(state, e.x, e.y, e.aim, 0.36, count, speed, 'chip', 2, 4, true);
    }
    const dive = 120 + 10 * e.diff;
    e.vx = Math.cos(e.aim) * dive;
    e.vy = Math.sin(e.aim) * dive;
    nextStage(e, 2);
    return true;
  }
  const accel = 1 + 1.4 * dt;
  if (Math.hypot(e.vx, e.vy) < 300) {
    e.vx *= accel;
    e.vy *= accel;
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  return e.x > -30 && e.x < WORLD_W + 30 && e.y < WORLD_H + 30 && e.y > -40;
}

function updateHeart(state: GameState, e: Enemy, dt: number): boolean {
  if (e.mode === 0) {
    if (glide(e, 1.0)) {
      nextStage(e, 1);
      e.fire = 0.25;
    }
    return true;
  }
  if (e.mode === 1) {
    e.x = e.tx + Math.sin(e.timer * 1.3) * 14;
    e.fire -= dt;
    if (e.fire <= 0) {
      const n = Math.min(30, 12 + 3 * e.diff);
      const speed = bulletSpeed(62, e.diff);
      const offset = (e.count % 2) * (Math.PI / n) + e.age * 0.3;
      radial(state, e.x, e.y + 2, n, offset, speed, 'heart', 0, 4.5);
      if (e.diff >= 2)
        radial(state, e.x, e.y + 2, n, offset + Math.PI / n, speed * 0.72, 'heart', 0, 4.5);
      e.count++;
      e.fire = Math.max(0.8, 1.3 - 0.06 * e.diff);
    }
    if (e.count >= 4 + Math.floor(e.diff / 2)) nextStage(e, 2);
    return true;
  }
  e.y -= 55 * dt;
  return e.y > -30;
}

function updateDiamond(state: GameState, e: Enemy, dt: number): boolean {
  if (e.mode === 0) {
    if (glide(e, 1.1)) {
      nextStage(e, 1);
      e.fire = 0.4;
    }
    return true;
  }
  if (e.mode === 1) {
    e.y = e.ty + Math.sin(e.timer * 2) * 3;
    if (e.warn > 0) {
      // Track the player while telegraphing, then hold the aim for the whole burst.
      e.aim = angleToPlayer(state, e.x, e.y);
      e.warn -= dt;
      if (e.warn <= 0) {
        e.warn = 0;
        e.fire = 0;
        e.spin = 3; // rounds left in this burst
      }
      return true;
    }
    if (e.spin > 0) {
      e.fire -= dt;
      if (e.fire <= 0) {
        const ways = e.diff >= 2 ? 5 : 3;
        const speed = bulletSpeed(105, e.diff);
        fan(state, e.x, e.y + 4, e.aim, 0.2 * (ways - 1), ways, speed, 'diamond', 2, 4.5, true);
        e.spin--;
        e.fire = 0.12;
        if (e.spin === 0) {
          e.count++;
          e.fire = Math.max(1.0, 1.7 - 0.1 * e.diff);
        }
      }
      return true;
    }
    if (e.count >= 4 + Math.floor(e.diff / 3)) {
      nextStage(e, 2);
      return true;
    }
    e.fire -= dt;
    if (e.fire <= 0) e.warn = TELEGRAPH_S + 0.05;
    return true;
  }
  e.x += e.dir * 95 * dt;
  return e.x > -30 && e.x < WORLD_W + 30;
}

function updateClub(state: GameState, e: Enemy, dt: number): boolean {
  if (e.mode === 0) {
    if (glide(e, 1.2)) nextStage(e, 1);
    return true;
  }
  if (e.mode === 1 || e.mode === 3) {
    e.spin += e.dir * 2.0 * dt;
    e.fire -= dt;
    if (e.fire <= 0) {
      const arms = e.diff >= 6 ? 5 : e.diff >= 3 ? 4 : 3;
      spiral(state, e.x, e.y, e.spin, arms, bulletSpeed(80, e.diff), 'club', 1, 5);
      e.fire += e.diff >= 4 ? 0.075 : 0.09;
    }
    if (e.timer >= 3.2) {
      nextStage(e, e.mode + 1);
      e.dir = -e.dir;
    }
    return true;
  }
  if (e.mode === 2) {
    if (e.timer >= 0.7) nextStage(e, 3);
    return true;
  }
  e.y -= 60 * dt;
  return e.y > -30;
}

export function updateEnemy(state: GameState, e: Enemy, dt: number): boolean {
  e.age += dt;
  e.timer += dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;
  switch (e.kind) {
    case 'spade':
      return updateSpade(state, e, dt);
    case 'heart':
      return updateHeart(state, e, dt);
    case 'diamond':
      return updateDiamond(state, e, dt);
    case 'club':
      return updateClub(state, e, dt);
    default:
      return true;
  }
}

/** Updates every non-boss enemy and removes the ones that left. */
export function updateEnemies(state: GameState, dt: number): void {
  const pool = state.enemies;
  for (let i = pool.n - 1; i >= 0; i--) {
    const e = at(pool, i);
    if (e.kind === 'boss') continue;
    if (!updateEnemy(state, e, dt)) release(pool, i);
  }
}
