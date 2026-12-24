// Shuffle Storm game logic: a card-casino bullet hell. No DOM access; everything is deterministic
// from the seed and the inputs, and runs in fixed ticks so Node tests can play whole runs.
// The hot loops reuse pooled objects and allocate nothing per tick.

import { findBoss, updateBoss } from './boss';
import { makeEnemy, updateEnemies } from './enemies';
import { makeGroup, startWave, updateWaves, MAX_GROUPS } from './waves';
import {
  FULL_HOUSE_BONUS,
  NO_PERKS,
  isFullHouse,
  startPower,
  startsWithWild,
  type DailyPerks,
} from './perks';
import {
  BOMB_INVULN_S,
  BULLET_HIT_SCALE,
  FOCUS_SPEED,
  MOVE_RAMP_S,
  GRAZE_R,
  HITBOX_R,
  HIT_INVULN_S,
  MAX_BULLETS,
  MAX_BULLET_SPEED,
  MAX_ENEMIES,
  MAX_FRAME_S,
  MAX_LIVES,
  MAX_PARTICLES,
  MAX_PICKUPS,
  MAX_POPUPS,
  MAX_POWER,
  MAX_SHOTS,
  PLAYER_MARGIN_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_Y,
  PLAYER_SPEED,
  START_X,
  START_Y,
  STEP_S,
  WILD_MAX,
  WORLD_H,
  WORLD_W,
  addWild,
  at,
  bumpCombo,
  burst,
  convertBullets,
  dropPickup,
  emit,
  fxRandom,
  makePool,
  maxLives,
  multiplier,
  onScreen,
  popup,
  random,
  release,
  ring,
  spawnParticle,
  take,
  type Bullet,
  type Enemy,
  type GameState,
  type Particle,
  type Pickup,
  type Popup,
  type Shot,
} from './world';

export * from './world';

export interface Input {
  /** Keyboard direction, each axis -1..1. */
  moveX: number;
  moveY: number;
  focus: boolean;
  /** A Wild Card press happened since the previous step call. */
  bomb: boolean;
  /** Pointer drag in progress: the ship eases towards (targetX, targetY). */
  pointer: boolean;
  targetX: number;
  targetY: number;
}

export const NO_INPUT: Input = {
  moveX: 0,
  moveY: 0,
  focus: false,
  bomb: false,
  pointer: false,
  targetX: 0,
  targetY: 0,
};

export const FIRE_INTERVAL_S = 1 / 12;
export const SHOT_SPEED = 560;
export const SHOT_DMG = 1;
export const FOCUS_SHOT_DMG = 1.6;
export const GRAZE_POINTS = 10;
export const GRAZE_WILD = 3;
export const KILL_WILD = 1.5;
export const XP_VALUE = 50;
export const POWER_BONUS = 1000;
export const COMBO_PER_KILL = 0.25;
export const COMBO_HOLD_S = 2.6;
/** Combo levels lost per second once the hold runs out. */
export const COMBO_DECAY = 1.2;
export const MAGNET_R = 150;
export const COLLECT_R = 16;
export const BOMB_SPEED = 720;
export const BOMB_MAX_R = 560;
export const HIT_STOP_S = 0.12;
export const RESTART_DELAY_S = 0.9;
/** Bullets near the player vanish when they are hit, so a hit never chains into another. */
export const HIT_CLEAR_R = 90;
const XP_DROPPED = { spade: 1, heart: 3, diamond: 3, club: 5, boss: 30 } as const;

export function createGame(seed: number, perks: DailyPerks = NO_PERKS): GameState {
  const plan = [];
  for (let i = 0; i < MAX_GROUPS; i++) plan.push(makeGroup());
  return {
    status: 'ready',
    rng: seed | 0,
    fxRng: (seed ^ 0x9e3779b9) | 0,
    time: 0,
    acc: 0,
    overTime: 0,
    player: {
      x: START_X,
      y: START_Y,
      prevX: START_X,
      prevY: START_Y,
      vx: 0,
      keyVX: 0,
      keyVY: 0,
      lives: MAX_LIVES,
      power: 1,
      invuln: 0,
      focus: false,
      fireTimer: 0,
    },
    shots: makePool<Shot>(MAX_SHOTS, () => ({ x: 0, y: 0, vx: 0, vy: 0, dmg: 0, focus: false })),
    bullets: makePool<Bullet>(MAX_BULLETS, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 0,
      shape: 'chip',
      tint: 0,
      accel: 0,
      curve: 0,
      age: 0,
      grazed: false,
      aimed: false,
    })),
    enemies: makePool<Enemy>(MAX_ENEMIES, makeEnemy),
    pickups: makePool<Pickup>(MAX_PICKUPS, () => ({
      kind: 'xp',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      magnet: false,
      value: 0,
    })),
    particles: makePool<Particle>(MAX_PARTICLES, () => ({
      kind: 'spark',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      size: 1,
      tint: 0,
      rot: 0,
      vr: 0,
    })),
    popups: makePool<Popup>(MAX_POPUPS, () => ({ x: 0, y: 0, age: 0, text: '', big: false })),
    score: 0,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    grazes: 0,
    kills: 0,
    wild: 0,
    bomb: { active: false, x: 0, y: 0, radius: 0, age: 0 },
    bombQueued: false,
    wave: 0,
    waveClock: 0,
    waveStage: 'fight',
    breather: 0,
    plan,
    planN: 0,
    loop: 0,
    bossDefeats: 0,
    powerCounter: 0,
    // The first power-up drops from the third kill, to teach pickups early.
    powerEvery: 3,
    freeze: 0,
    shake: 0,
    flash: 0,
    events: [],
    perks,
  };
}

/** The run's score, including the full-house bonus from today's dailies. */
export function score(state: GameState): number {
  return isFullHouse(state.perks) ? Math.round(state.score * FULL_HOUSE_BONUS) : state.score;
}

export function canRestart(state: GameState): boolean {
  return state.status === 'ready' || (state.status === 'over' && state.overTime >= RESTART_DELAY_S);
}

/** Starts from the title screen, or a fresh run (seeded from this one) after game over. */
export function startRun(state: GameState): GameState {
  if (!canRestart(state)) return state;
  const next = state.status === 'ready' ? state : createGame(state.rng, state.perks);
  next.status = 'running';
  next.player.power = startPower(next.perks);
  next.player.lives = maxLives(next);
  if (startsWithWild(next.perks)) next.wild = WILD_MAX;
  startWave(next, 1);
  next.events.length = 0;
  return next;
}

export function pause(state: GameState): GameState {
  if (state.status === 'running') state.status = 'paused';
  return state;
}

export function resume(state: GameState): GameState {
  if (state.status === 'paused') state.status = 'running';
  return state;
}

/** Ends a run early (the popup is closing). */
export function endRun(state: GameState): GameState {
  if (state.status === 'running' || state.status === 'paused') {
    state.status = 'over';
    state.overTime = 0;
  }
  return state;
}

/**
 * Advances the game by a frame of `dtMs` in fixed STEP_S ticks (a frame is clamped to
 * MAX_FRAME_S). Mutates and returns `state`; `state.events` lists what happened in this call.
 */
export function step(state: GameState, input: Input, dtMs: number): GameState {
  state.events.length = 0;
  const dt = Math.min(Math.max(dtMs, 0) / 1000, MAX_FRAME_S);
  if (state.status === 'over') {
    state.overTime += dt;
    updateEffects(state, dt);
    return state;
  }
  if (state.status !== 'running') return state;
  if (input.bomb) state.bombQueued = true;
  state.acc += dt;
  while (state.acc >= STEP_S && state.status === 'running') {
    tick(state, input);
    state.acc -= STEP_S;
  }
  return state;
}

function tick(state: GameState, input: Input): void {
  const dt = STEP_S;
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;
  if (state.freeze > 0) {
    state.freeze = Math.max(0, state.freeze - dt);
    return;
  }
  state.time += dt;
  movePlayer(state, input, dt);
  if (state.bombQueued) {
    state.bombQueued = false;
    if (state.wild >= WILD_MAX && !state.bomb.active) triggerBomb(state);
  }
  firePlayer(state, dt);
  updateWaves(state, dt);
  updateEnemies(state, dt);
  const boss = findBoss(state);
  if (boss) updateBoss(state, boss, dt);
  updateShots(state, dt);
  const hit = updateBullets(state, dt) || touchesEnemy(state);
  if (hit) hitPlayer(state);
  if (state.status !== 'running') return;
  updatePickups(state, dt);
  updateTimers(state, dt);
  updateEffects(state, dt);
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Eases a velocity towards `target`; letting go or reversing drops it to zero first. */
function rampSpeed(v: number, target: number, dt: number): number {
  const from = target === 0 || v * target < 0 ? 0 : v;
  return from + (target - from) * (1 - Math.exp(-dt / MOVE_RAMP_S));
}

function movePlayer(state: GameState, input: Input, dt: number): void {
  const p = state.player;
  p.focus = input.focus;
  const speed = p.focus ? FOCUS_SPEED : PLAYER_SPEED;
  const startX = p.x;
  if (input.pointer) {
    const tx = clamp(input.targetX, PLAYER_MARGIN_X, WORLD_W - PLAYER_MARGIN_X);
    const ty = clamp(input.targetY, PLAYER_MIN_Y, PLAYER_MAX_Y);
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      // Ease towards the finger, but never faster than 1.6x keyboard speed.
      const move = Math.min(dist * Math.min(1, 14 * dt), speed * 1.6 * dt);
      p.x += (dx / dist) * move;
      p.y += (dy / dist) * move;
    }
    p.keyVX = p.keyVY = 0;
  } else {
    let mx = clamp(input.moveX, -1, 1);
    let my = clamp(input.moveY, -1, 1);
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    p.keyVX = rampSpeed(p.keyVX, mx * speed, dt);
    p.keyVY = rampSpeed(p.keyVY, my * speed, dt);
    p.x += p.keyVX * dt;
    p.y += p.keyVY * dt;
  }
  p.x = clamp(p.x, PLAYER_MARGIN_X, WORLD_W - PLAYER_MARGIN_X);
  p.y = clamp(p.y, PLAYER_MIN_Y, PLAYER_MAX_Y);
  // Smoothed horizontal velocity, for the ship's bank.
  p.vx += ((p.x - startX) / dt - p.vx) * Math.min(1, 12 * dt);
}

function addShot(state: GameState, x: number, y: number, angle: number, focus: boolean): void {
  const s = take(state.shots);
  if (!s) return;
  s.x = x;
  s.y = y;
  s.vx = Math.sin(angle) * SHOT_SPEED;
  s.vy = -Math.cos(angle) * SHOT_SPEED;
  s.dmg = focus ? FOCUS_SHOT_DMG : SHOT_DMG;
  s.focus = focus;
}

const SPREAD = [0, 0.12, 0.26, 0.42];

function firePlayer(state: GameState, dt: number): void {
  const p = state.player;
  p.fireTimer -= dt;
  if (p.fireTimer > 0) return;
  p.fireTimer += FIRE_INTERVAL_S;
  const y = p.y - 14;
  if (p.focus) {
    // Focus: a tight, stronger stream; one more barrel per power level.
    const n = p.power + 1;
    for (let i = 0; i < n; i++) addShot(state, p.x + (i - (n - 1) / 2) * 3.5, y, 0, true);
    return;
  }
  addShot(state, p.x - 5, y, 0, false);
  addShot(state, p.x + 5, y, 0, false);
  for (let level = 2; level <= p.power; level++) {
    const a = SPREAD[level - 1] ?? 0;
    addShot(state, p.x - 8, y + 4, -a, false);
    addShot(state, p.x + 8, y + 4, a, false);
  }
}

function triggerBomb(state: GameState): void {
  const p = state.player;
  state.wild = 0;
  const bomb = state.bomb;
  bomb.active = true;
  bomb.x = p.x;
  bomb.y = p.y;
  bomb.radius = 0;
  bomb.age = 0;
  p.invuln = Math.max(p.invuln, BOMB_INVULN_S);
  state.freeze = 0.05;
  state.shake = Math.max(state.shake, 6);
  state.flash = 1;
  emit(state, 'bomb');
  const pool = state.enemies;
  for (let i = pool.n - 1; i >= 0; i--) {
    const e = at(pool, i);
    if (!onScreen(e.x, e.y, 0)) continue;
    damage(state, i, e.kind === 'boss' ? e.maxHp * 0.06 : 30, e.x, e.y);
  }
}

function updateShots(state: GameState, dt: number): void {
  const shots = state.shots;
  const enemies = state.enemies;
  for (let i = shots.n - 1; i >= 0; i--) {
    const s = at(shots, i);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y < -12 || s.x < -12 || s.x > WORLD_W + 12) {
      release(shots, i);
      continue;
    }
    for (let j = enemies.n - 1; j >= 0; j--) {
      const e = at(enemies, j);
      if (e.y < -e.r * 0.3) continue;
      const dx = s.x - e.x;
      const dy = s.y - e.y;
      const rr = e.r + 3;
      if (dx * dx + dy * dy >= rr * rr) continue;
      damage(state, j, s.dmg, s.x, s.y);
      release(shots, i);
      break;
    }
  }
}

/** Damages enemy slot i; kills (and releases) it at 0 HP. */
function damage(state: GameState, i: number, amount: number, x: number, y: number): void {
  const e = at(state.enemies, i);
  if (e.kind === 'boss' && (e.shield > 0 || e.mode === 0)) {
    if (fxRandom(state) < 0.3) spawnParticle(state, 'spark', x, y, 0, 60, 0.15, 2, 3);
    return;
  }
  e.hp -= amount;
  e.hitFlash = 0.06;
  if (fxRandom(state) < 0.35) spawnParticle(state, 'spark', x, y, 0, 70, 0.18, 2, 3);
  if (e.hp <= 0) kill(state, i);
}

const KIND_TINT = { spade: 1, heart: 0, diamond: 2, club: 1, boss: 0 } as const;

function kill(state: GameState, i: number): void {
  const e = at(state.enemies, i);
  const boss = e.kind === 'boss';
  const points = e.value * multiplier(state);
  state.score += points;
  state.kills++;
  popup(state, e.x, e.y - 12, `+${points.toLocaleString('en-US')}`, boss);
  bumpCombo(state, boss ? 2 : COMBO_PER_KILL, COMBO_HOLD_S);
  addWild(state, boss ? 40 : KILL_WILD);
  burst(state, e.x, e.y, boss ? 40 : 12, KIND_TINT[e.kind], boss ? 260 : 150);
  ring(state, e.x, e.y, e.r * 2.4, KIND_TINT[e.kind]);
  const gems = XP_DROPPED[e.kind];
  for (let c = 0; c < gems; c++) {
    const a = random(state) * Math.PI * 2;
    const s = 40 + random(state) * 70;
    dropPickup(state, 'xp', e.x, e.y, Math.cos(a) * s, Math.sin(a) * s - 40, boss, XP_VALUE);
  }
  state.powerCounter++;
  if (state.powerCounter >= state.powerEvery) {
    state.powerCounter = 0;
    state.powerEvery = 12;
    dropPickup(state, 'power', e.x, e.y, 0, -60, false, POWER_BONUS);
  }
  if (boss) bossDown(state, e);
  release(state.enemies, i);
}

function bossDown(state: GameState, e: Enemy): void {
  state.loop++;
  state.bossDefeats++;
  state.freeze = 0.35;
  state.shake = 12;
  state.flash = 1;
  state.player.lives = Math.min(maxLives(state), state.player.lives + 1);
  convertBullets(state, e.x, e.y, 9999, true);
  for (let i = 0; i < 150; i++) {
    const a = fxRandom(state) * Math.PI * 2;
    const s = 60 + fxRandom(state) * 260;
    spawnParticle(
      state,
      'confetti',
      e.x,
      e.y,
      Math.cos(a) * s,
      Math.sin(a) * s - 120,
      1.4 + fxRandom(state) * 1.2,
      4 + fxRandom(state) * 3,
      i % 4,
    );
  }
  dropPickup(state, 'power', e.x, e.y, 0, -60, true, POWER_BONUS);
  emit(state, 'bossDown');
}

/** Moves bullets, grazes, and reports whether one hit the player. */
function updateBullets(state: GameState, dt: number): boolean {
  const pool = state.bullets;
  const p = state.player;
  const bomb = state.bomb;
  const vulnerable = p.invuln <= 0;
  let hit = false;
  for (let i = pool.n - 1; i >= 0; i--) {
    const b = at(pool, i);
    b.age += dt;
    if (b.accel !== 0) {
      const sp = Math.hypot(b.vx, b.vy);
      const next = clamp(sp + b.accel * dt, 20, MAX_BULLET_SPEED);
      b.vx *= next / sp;
      b.vy *= next / sp;
    }
    if (b.curve !== 0) {
      const c = Math.cos(b.curve * dt);
      const s = Math.sin(b.curve * dt);
      const vx = b.vx * c - b.vy * s;
      b.vy = b.vx * s + b.vy * c;
      b.vx = vx;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!onScreen(b.x, b.y, 24)) {
      release(pool, i);
      continue;
    }
    if (bomb.active) {
      const bx = b.x - bomb.x;
      const by = b.y - bomb.y;
      if (bx * bx + by * by < bomb.radius * bomb.radius) {
        dropPickup(state, 'xp', b.x, b.y, b.vx * 0.2, b.vy * 0.2, true, 10);
        release(pool, i);
        continue;
      }
    }
    if (!vulnerable) continue;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d2 = dx * dx + dy * dy;
    const hr = b.r * BULLET_HIT_SCALE + HITBOX_R;
    if (d2 < hr * hr) {
      hit = true;
      continue;
    }
    const gr = GRAZE_R + b.r;
    if (!b.grazed && d2 < gr * gr) {
      b.grazed = true;
      graze(state, b, dx, dy);
    }
  }
  return hit;
}

function graze(state: GameState, b: Bullet, dx: number, dy: number): void {
  state.grazes++;
  state.score += GRAZE_POINTS * multiplier(state);
  addWild(state, GRAZE_WILD);
  bumpCombo(state, 0.02, 0.8);
  const d = Math.hypot(dx, dy) || 1;
  for (let k = 0; k < 2; k++) {
    const jitter = (fxRandom(state) - 0.5) * 80;
    spawnParticle(
      state,
      'spark',
      b.x,
      b.y,
      (dx / d) * 120 + jitter,
      (dy / d) * 120 - jitter,
      0.22,
      2,
      2,
    );
  }
}

function touchesEnemy(state: GameState): boolean {
  const p = state.player;
  if (p.invuln > 0) return false;
  const pool = state.enemies;
  for (let i = 0; i < pool.n; i++) {
    const e = at(pool, i);
    const r = e.r * (e.kind === 'boss' ? 0.7 : 0.6) + HITBOX_R;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

function hitPlayer(state: GameState): void {
  const p = state.player;
  p.lives--;
  p.power = Math.max(1, p.power - 1);
  state.combo = 1;
  state.comboTimer = 0;
  state.freeze = HIT_STOP_S;
  state.shake = Math.max(state.shake, 8);
  state.flash = Math.max(state.flash, 0.5);
  burst(state, p.x, p.y, 22, 0, 170);
  ring(state, p.x, p.y, 40, 0);
  convertBullets(state, p.x, p.y, HIT_CLEAR_R, false);
  emit(state, 'hit');
  if (p.lives > 0) {
    p.invuln = HIT_INVULN_S;
    return;
  }
  state.status = 'over';
  state.overTime = 0;
  state.shake = 12;
  burst(state, p.x, p.y, 40, 3, 240);
  emit(state, 'over');
}

function updatePickups(state: GameState, dt: number): void {
  const pool = state.pickups;
  const p = state.player;
  for (let i = pool.n - 1; i >= 0; i--) {
    const k = at(pool, i);
    k.age += dt;
    const dx = p.x - k.x;
    const dy = p.y - k.y;
    const d = Math.hypot(dx, dy);
    if (d < COLLECT_R) {
      collect(state, k);
      release(pool, i);
      continue;
    }
    if ((k.magnet && k.age > 0.25) || (p.focus && d < MAGNET_R)) {
      const ease = Math.min(1, 10 * dt);
      k.vx += ((dx / d) * 380 - k.vx) * ease;
      k.vy += ((dy / d) * 380 - k.vy) * ease;
    } else {
      k.vx *= 1 - Math.min(1, 2.5 * dt);
      k.vy = Math.min(k.vy + 160 * dt, k.kind === 'power' ? 45 : 65);
    }
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    if (k.y > WORLD_H + 14) release(pool, i);
  }
}

function collect(state: GameState, k: Pickup): void {
  if (k.kind === 'xp') {
    state.score += k.value;
    if (fxRandom(state) < 0.5) spawnParticle(state, 'spark', k.x, k.y, 0, -50, 0.2, 2, 5);
    return;
  }
  const p = state.player;
  if (p.power < MAX_POWER) {
    p.power++;
    popup(state, k.x, k.y - 10, 'POWER UP!');
    emit(state, 'power');
  } else {
    state.score += POWER_BONUS;
    popup(state, k.x, k.y - 10, `+${POWER_BONUS.toLocaleString('en-US')}`);
  }
  ring(state, p.x, p.y, 26, 2);
}

function updateTimers(state: GameState, dt: number): void {
  const p = state.player;
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (state.comboTimer > 0) state.comboTimer = Math.max(0, state.comboTimer - dt);
  else if (state.combo > 1) state.combo = Math.max(1, state.combo - COMBO_DECAY * dt);
  const bomb = state.bomb;
  if (bomb.active) {
    bomb.age += dt;
    bomb.radius += BOMB_SPEED * dt;
    if (bomb.radius > BOMB_MAX_R) bomb.active = false;
  }
}

/** Particles, popups and screen effects: also run after game over. */
function updateEffects(state: GameState, dt: number): void {
  state.shake = Math.max(0, state.shake - 30 * dt);
  state.flash = Math.max(0, state.flash - 2.5 * dt);
  const parts = state.particles;
  for (let i = parts.n - 1; i >= 0; i--) {
    const q = at(parts, i);
    q.life -= dt;
    if (q.life <= 0) {
      release(parts, i);
      continue;
    }
    if (q.kind === 'confetti') {
      q.vx *= 1 - Math.min(1, 1.5 * dt);
      q.vy = Math.min(q.vy + 260 * dt, 90);
    } else if (q.kind === 'debris') {
      q.vy += 200 * dt;
    } else if (q.kind === 'spark') {
      q.vx *= 1 - Math.min(1, 4 * dt);
      q.vy *= 1 - Math.min(1, 4 * dt);
    }
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.rot += q.vr * dt;
  }
  const pops = state.popups;
  for (let i = pops.n - 1; i >= 0; i--) {
    const q = at(pops, i);
    q.age += dt;
    q.y -= 26 * dt;
    if (q.age > (q.big ? 1.6 : 0.8)) release(pops, i);
  }
}
