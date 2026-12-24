// Shuffle Storm: world types, constants, object pools and the small helpers every system shares.
// No DOM access: the whole game simulation runs in Node tests. Coordinates are canvas pixels with
// y growing downwards; the playfield is WORLD_W x WORLD_H.

import { extraHearts, type DailyPerks } from './perks';

export const WORLD_W = 330;
export const WORLD_H = 384;

/** The simulation advances in fixed ticks of STEP_S; a frame never advances more than MAX_FRAME_S. */
export const STEP_S = 1 / 120;
export const MAX_FRAME_S = 0.1;

export const MAX_BULLETS = 600;
export const MAX_SHOTS = 160;
export const MAX_ENEMIES = 48;
export const MAX_PICKUPS = 220;
export const MAX_PARTICLES = 480;
export const MAX_POPUPS = 24;

/** The player's real hitbox: a few pixels, far smaller than the ship sprite. */
export const HITBOX_R = 1.75;
/** A bullet only hits within this share of its drawn radius, so close weaving through feels fair. */
export const BULLET_HIT_SCALE = 0.6;
/** Bullets passing within this ring (but missing the hitbox) count as a graze. */
export const GRAZE_R = 18;
/** No bullet ever appears closer than this to the player. */
export const SAFE_SPAWN_R = 40;
export const MAX_BULLET_SPEED = 240;
/** Telegraph time before any aimed attack. */
export const TELEGRAPH_S = 0.5;

export const PLAYER_SPEED = 175;
export const FOCUS_SPEED = 72;
/**
 * Keyboard speed eases up with this time constant (95% after three), so a tap nudges the ship
 * a fraction of a pixel for fine dodging; letting go stops it at once.
 */
export const MOVE_RAMP_S = 0.025;
/** The ship stays in the lower part of the table, below where enemies enter. */
export const PLAYER_MIN_Y = 140;
export const PLAYER_MAX_Y = WORLD_H - 18;
export const PLAYER_MARGIN_X = 10;
export const START_X = WORLD_W / 2;
export const START_Y = WORLD_H - 48;

export const MAX_LIVES = 3;
export const MAX_POWER = 4;
export const MAX_COMBO = 8;
export const WILD_MAX = 100;
export const HIT_INVULN_S = 2.2;
export const BOMB_INVULN_S = 2.5;

export type Status = 'ready' | 'running' | 'paused' | 'over';
export type BulletShape = 'chip' | 'heart' | 'diamond' | 'club' | 'card';
/** Bullet colours, mapped to theme tokens by the renderer: 0 red, 1 cool, 2 gold. */
export type Tint = 0 | 1 | 2;
export type EnemyKind = 'spade' | 'heart' | 'diamond' | 'club' | 'boss';
export type Formation = 'column' | 'dive' | 'vee' | 'side' | 'single' | 'pair' | 'row';
export type ParticleKind = 'spark' | 'debris' | 'ring' | 'confetti';
export type GameEvent =
  | 'start'
  | 'wave'
  | 'boss'
  | 'phase'
  | 'bossDown'
  | 'hit'
  | 'bomb'
  | 'wildReady'
  | 'power'
  | 'over';

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  shape: BulletShape;
  tint: Tint;
  /** Speed change along the direction of travel, px/s². */
  accel: number;
  /** Turn rate, rad/s. */
  curve: number;
  age: number;
  grazed: boolean;
  /** Fired at the player's position (always after a telegraph). */
  aimed: boolean;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  focus: boolean;
}

export interface Enemy {
  kind: EnemyKind;
  formation: Formation;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  age: number;
  /** Behaviour stage. */
  mode: number;
  /** Seconds in the current stage. */
  timer: number;
  /** Countdown to the next volley. */
  fire: number;
  /** Volleys fired in this stage. */
  count: number;
  /** Locked aim angle. */
  aim: number;
  /** Telegraph seconds remaining; > 0 while the enemy is about to fire an aimed attack. */
  warn: number;
  spin: number;
  spin2: number;
  /** Spare timer for enemies that run two patterns at once. */
  aux: number;
  dir: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  hitFlash: number;
  value: number;
  shoots: boolean;
  /** Difficulty level when spawned. */
  diff: number;
  /** Boss only: 0 Fan, 1 Shuffle, 2 Deal. */
  phase: number;
  /** Boss only: seconds of invulnerability left. */
  shield: number;
}

export interface Pickup {
  kind: 'xp' | 'power';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** Flies to the player regardless of focus (bomb and boss rewards). */
  magnet: boolean;
  value: number;
}

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  /** 0-2 bullet tints, 3 card, 4 ink-ish, 5 XP (renderer decides). */
  tint: number;
  rot: number;
  vr: number;
}

export interface Popup {
  x: number;
  y: number;
  age: number;
  text: string;
  big: boolean;
}

export interface Group {
  at: number;
  kind: EnemyKind;
  formation: Formation;
  count: number;
  gap: number;
  x: number;
  /** -1 enters from the left, 1 from the right. */
  side: number;
  spawned: number;
  diff: number;
}

export interface Player {
  x: number;
  y: number;
  /** Position before the latest tick, so the ship can be drawn between ticks. */
  prevX: number;
  prevY: number;
  /** Smoothed horizontal speed, for the ship's bank. */
  vx: number;
  /** Keyboard velocity, px/s per axis (ramps up; zero when the keys are let go). */
  keyVX: number;
  keyVY: number;
  lives: number;
  power: number;
  invuln: number;
  focus: boolean;
  fireTimer: number;
}

export interface Bomb {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  age: number;
}

export interface Pool<T> {
  readonly items: T[];
  n: number;
}

export interface GameState {
  status: Status;
  rng: number;
  /** Separate stream for cosmetic randomness, so effects never change gameplay. */
  fxRng: number;
  /** Seconds of play in this run (frozen while paused). */
  time: number;
  acc: number;
  /** Seconds since the run ended. */
  overTime: number;
  player: Player;
  shots: Pool<Shot>;
  bullets: Pool<Bullet>;
  enemies: Pool<Enemy>;
  pickups: Pool<Pickup>;
  particles: Pool<Particle>;
  popups: Pool<Popup>;
  score: number;
  /** Combo level, 1 to MAX_COMBO; the multiplier is its floor. */
  combo: number;
  comboTimer: number;
  maxCombo: number;
  grazes: number;
  kills: number;
  wild: number;
  bomb: Bomb;
  bombQueued: boolean;
  wave: number;
  /** Seconds since the wave started. */
  waveClock: number;
  /** 'fight' while a wave runs, 'clear' during the breather after it. */
  waveStage: 'fight' | 'clear';
  breather: number;
  plan: Group[];
  planN: number;
  /** Times The Dealer has been beaten. */
  loop: number;
  bossDefeats: number;
  powerCounter: number;
  powerEvery: number;
  /** Hit-stop seconds remaining. */
  freeze: number;
  shake: number;
  flash: number;
  /** Things that happened during the last step() call, for announcements and effects. */
  events: GameEvent[];
  /** Bonuses earned from today's dailies, applied when a run starts. */
  perks: DailyPerks;
}

export function makePool<T>(capacity: number, make: () => T): Pool<T> {
  const items: T[] = [];
  for (let i = 0; i < capacity; i++) items.push(make());
  return { items, n: 0 };
}

/** Live slot i of a pool (callers keep i below pool.n). */
export function at<T>(pool: Pool<T>, i: number): T {
  return pool.items[i] as T;
}

/** The next free slot, or null when the pool is full. Slots are reused, never allocated. */
export function take<T>(pool: Pool<T>): T | null {
  if (pool.n >= pool.items.length) return null;
  return pool.items[pool.n++] as T;
}

/** Frees slot i by swapping it with the last live slot. Iterate pools backwards when releasing. */
export function release<T>(pool: Pool<T>, i: number): void {
  const last = --pool.n;
  if (i === last) return;
  const items = pool.items;
  const freed = items[i] as T;
  items[i] = items[last] as T;
  items[last] = freed;
}

/** mulberry32: returns [value in 0..1, next state]. */
function nextRandom(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function random(state: GameState): number {
  const [value, next] = nextRandom(state.rng);
  state.rng = next;
  return value;
}

export function fxRandom(state: GameState): number {
  const [value, next] = nextRandom(state.fxRng);
  state.fxRng = next;
  return value;
}

export function emit(state: GameState, event: GameEvent): void {
  state.events.push(event);
}

export function angleToPlayer(state: GameState, x: number, y: number): number {
  return Math.atan2(state.player.y - y, state.player.x - x);
}

export function multiplier(state: GameState): number {
  return Math.floor(state.combo);
}

/** Hearts the player can hold this run (three, plus one from the daily perk). */
export function maxLives(state: GameState): number {
  return MAX_LIVES + extraHearts(state.perks);
}

/**
 * Spawns one enemy bullet. Refuses (returns false) when the pool is full or the bullet would
 * appear on top of the player, and caps its speed.
 */
export function fireBullet(
  state: GameState,
  x: number,
  y: number,
  angle: number,
  speed: number,
  shape: BulletShape,
  tint: Tint,
  r: number,
  aimed = false,
  accel = 0,
  curve = 0,
): boolean {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  if (dx * dx + dy * dy < SAFE_SPAWN_R * SAFE_SPAWN_R) return false;
  const b = take(state.bullets);
  if (!b) return false;
  const s = Math.min(speed, MAX_BULLET_SPEED);
  b.x = x;
  b.y = y;
  b.vx = Math.cos(angle) * s;
  b.vy = Math.sin(angle) * s;
  b.r = r;
  b.shape = shape;
  b.tint = tint;
  b.accel = accel;
  b.curve = curve;
  b.age = 0;
  b.grazed = false;
  b.aimed = aimed;
  return true;
}

export function spawnParticle(
  state: GameState,
  kind: ParticleKind,
  x: number,
  y: number,
  vx: number,
  vy: number,
  life: number,
  size: number,
  tint: number,
): void {
  const p = take(state.particles);
  if (!p) return;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.life = life;
  p.max = life;
  p.size = size;
  p.tint = tint;
  p.rot = fxRandom(state) * Math.PI * 2;
  p.vr = (fxRandom(state) - 0.5) * 14;
}

/** A radial puff of sparks and debris. */
export function burst(
  state: GameState,
  x: number,
  y: number,
  count: number,
  tint: number,
  speed: number,
): void {
  for (let i = 0; i < count; i++) {
    const a = fxRandom(state) * Math.PI * 2;
    const s = speed * (0.35 + fxRandom(state) * 0.75);
    const kind: ParticleKind = i % 3 === 0 ? 'debris' : 'spark';
    spawnParticle(
      state,
      kind,
      x,
      y,
      Math.cos(a) * s,
      Math.sin(a) * s,
      0.3 + fxRandom(state) * 0.35,
      kind === 'debris' ? 3 : 2,
      tint,
    );
  }
}

export function ring(state: GameState, x: number, y: number, size: number, tint: number): void {
  spawnParticle(state, 'ring', x, y, 0, 0, 0.4, size, tint);
}

export function popup(state: GameState, x: number, y: number, text: string, big = false): void {
  const p = take(state.popups);
  if (!p) return;
  p.x = Math.max(24, Math.min(WORLD_W - 24, x));
  p.y = y;
  p.age = 0;
  p.text = text;
  p.big = big;
}

export function addWild(state: GameState, amount: number): void {
  const before = state.wild;
  state.wild = Math.min(WILD_MAX, state.wild + amount);
  if (before < WILD_MAX && state.wild >= WILD_MAX) emit(state, 'wildReady');
}

export function bumpCombo(state: GameState, amount: number, hold: number): void {
  state.combo = Math.min(MAX_COMBO, state.combo + amount);
  state.comboTimer = Math.max(state.comboTimer, hold);
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
}

export function dropPickup(
  state: GameState,
  kind: Pickup['kind'],
  x: number,
  y: number,
  vx: number,
  vy: number,
  magnet: boolean,
  value: number,
): void {
  const p = take(state.pickups);
  if (!p) return;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.age = 0;
  p.magnet = magnet;
  p.value = value;
}

/** Turns bullets inside `radius` of (x, y) into XP (or just sparks when `xp` is false). */
export function convertBullets(
  state: GameState,
  x: number,
  y: number,
  radius: number,
  xp: boolean,
): number {
  const pool = state.bullets;
  const r2 = radius * radius;
  let converted = 0;
  for (let i = pool.n - 1; i >= 0; i--) {
    const b = at(pool, i);
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy > r2) continue;
    if (xp) dropPickup(state, 'xp', b.x, b.y, b.vx * 0.2, b.vy * 0.2, true, 10);
    if (converted % 3 === 0) spawnParticle(state, 'spark', b.x, b.y, 0, -20, 0.25, 2, b.tint);
    release(pool, i);
    converted++;
  }
  return converted;
}

export function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

export function onScreen(x: number, y: number, margin: number): boolean {
  return x > -margin && x < WORLD_W + margin && y > -margin && y < WORLD_H + margin;
}
