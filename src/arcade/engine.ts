// Dilly Run game logic. No DOM access: everything here runs in Node tests.
// Vertical positions are elevations in px above the table edge (up is positive).

export const WORLD_W = 330;
export const WORLD_H = 270;
export const GROUND_Y = 226;
export const HERO_X = 40;
export const HERO_W = 28;
export const HERO_H = 38;
export const DUCK_W = 34;
export const DUCK_H = 22;

export const STEP_S = 1 / 120;
export const MAX_FRAME_S = 0.1;

export const JUMP_V = 640;
export const GRAVITY = 3600;
const GRAVITY_HELD = 1800;
const FAST_FALL = 2;
const JUMP_BUFFER_S = 0.12;

export const START_SPEED = 220;
export const MAX_SPEED = 520;
const ACCEL = 5;

const CHIP_W = 26;
export const CHIP_H = 7;
const DOUBLE_W = 50;
export const DICE_SIZE = 22;
export const DICE_ELEVATION = 24;
const TOKEN_SIZE = 16;
export const TOKEN_BONUS = 25;

const REACTION_S = 0.25;
// Longest possible airtime (jump held to the apex): the hero must land before it can react again.
const APEX = (JUMP_V * JUMP_V) / (2 * GRAVITY_HELD);
export const FULL_AIR_S = JUMP_V / GRAVITY_HELD + Math.sqrt((2 * APEX) / GRAVITY);
// Obstacles reach the hero up to ~1.5 s after spawning, so gaps are sized for the speed then.
const LOOKAHEAD_S = 2;
const FIRST_SPAWN_PX = START_SPEED * 1.4;
export const RESTART_DELAY_S = 0.45;

export type Status = 'ready' | 'running' | 'paused' | 'over';
export type ThingKind = 'chips' | 'dice' | 'token';

export interface Thing {
  id: number;
  kind: ThingKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Chips in the (front) stack. */
  size: number;
}

export interface Hero {
  y: number;
  vy: number;
  ducking: boolean;
}

export interface GameState {
  status: Status;
  rng: number;
  /** Seconds of play in this run. */
  time: number;
  distance: number;
  bonus: number;
  speed: number;
  acc: number;
  hero: Hero;
  things: Thing[];
  nextId: number;
  untilSpawn: number;
  jumpBuffer: number;
  /** Seconds since the run ended (drives the end-of-run effects and restart delay). */
  overTime: number;
  /** Run time of the last token pickup, or -1. */
  lastPickup: number;
}

export interface Input {
  /** A jump press happened since the previous step call. */
  jumpPressed: boolean;
  jumpHeld: boolean;
  duck: boolean;
}

export const NO_INPUT: Input = { jumpPressed: false, jumpHeld: false, duck: false };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** mulberry32: returns [value in 0..1, next state]. */
function nextRandom(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

function random(state: GameState): number {
  const [value, next] = nextRandom(state.rng);
  state.rng = next;
  return value;
}

export function createGame(seed: number): GameState {
  return {
    status: 'ready',
    rng: seed | 0,
    time: 0,
    distance: 0,
    bonus: 0,
    speed: START_SPEED,
    acc: 0,
    hero: { y: 0, vy: 0, ducking: false },
    things: [],
    nextId: 1,
    untilSpawn: FIRST_SPAWN_PX,
    jumpBuffer: 0,
    overTime: 0,
    lastPickup: -1,
  };
}

export function score(state: GameState): number {
  return Math.floor(state.distance / 10) + state.bonus;
}

export function speedAt(time: number): number {
  return Math.min(MAX_SPEED, START_SPEED + ACCEL * time);
}

/** Smallest free run between two obstacles that still leaves time to land and react. */
export function minGapPx(speed: number): number {
  return speed * (FULL_AIR_S + REACTION_S) + HERO_W;
}

export function canRestart(state: GameState): boolean {
  return state.status === 'ready' || (state.status === 'over' && state.overTime >= RESTART_DELAY_S);
}

/** Starts from the ready screen, or a fresh run (seeded from this one) after game over. */
export function startRun(state: GameState): GameState {
  if (!canRestart(state)) return state;
  const next = state.status === 'ready' ? state : createGame(state.rng);
  next.status = 'running';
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
 * Advances the game by a frame of `dtMs`, in fixed 1/120 s ticks. Mutates and returns `state`
 * so the render loop allocates nothing per frame.
 */
export function step(state: GameState, input: Input, dtMs: number): GameState {
  const dt = Math.min(Math.max(dtMs, 0) / 1000, MAX_FRAME_S);
  if (state.status === 'over') {
    state.overTime += dt;
    return state;
  }
  if (state.status !== 'running') return state;
  if (input.jumpPressed) state.jumpBuffer = JUMP_BUFFER_S;
  state.acc += dt;
  while (state.acc >= STEP_S && state.status === 'running') {
    tick(state, input);
    state.acc -= STEP_S;
  }
  return state;
}

function tick(state: GameState, input: Input): void {
  state.time += STEP_S;
  state.speed = speedAt(state.time);
  const dx = state.speed * STEP_S;
  state.distance += dx;
  moveHero(state, input);
  for (const thing of state.things) thing.x -= dx;
  state.things = state.things.filter((thing) => thing.x + thing.w > -20);
  state.untilSpawn -= dx;
  if (state.untilSpawn <= 0) spawn(state);
  collide(state);
}

function moveHero(state: GameState, input: Input): void {
  const hero = state.hero;
  if (state.jumpBuffer > 0) {
    if (hero.y === 0 && hero.vy === 0) {
      hero.vy = JUMP_V;
      state.jumpBuffer = 0;
    } else {
      state.jumpBuffer = Math.max(0, state.jumpBuffer - STEP_S);
    }
  }
  if (hero.y > 0 || hero.vy > 0) {
    let gravity = hero.vy > 0 && input.jumpHeld ? GRAVITY_HELD : GRAVITY;
    if (input.duck) gravity = GRAVITY * FAST_FALL;
    hero.vy -= gravity * STEP_S;
    hero.y += hero.vy * STEP_S;
    if (hero.y <= 0) {
      hero.y = 0;
      hero.vy = 0;
    }
  }
  hero.ducking = input.duck && hero.y === 0;
}

function pickKind(state: GameState): ThingKind {
  if (state.time < 6) return 'chips';
  return random(state) < (state.time < 30 ? 0.3 : 0.38) ? 'dice' : 'chips';
}

function makeThing(state: GameState, kind: ThingKind, x: number): Thing {
  const id = state.nextId++;
  if (kind === 'dice')
    return { id, kind, x, y: DICE_ELEVATION, w: DICE_SIZE, h: DICE_SIZE, size: 0 };
  if (kind === 'token') {
    const y = 58 + Math.floor(random(state) * 26);
    return { id, kind, x, y, w: TOKEN_SIZE, h: TOKEN_SIZE, size: 0 };
  }
  const size = 2 + Math.floor(random(state) * (state.time < 15 ? 2 : 4));
  const wide = state.time > 25 && random(state) < 0.25;
  return { id, kind, x, y: 0, w: wide ? DOUBLE_W : CHIP_W, h: size * CHIP_H, size };
}

function spawn(state: GameState): void {
  // untilSpawn overshoots by up to one tick; shifting by it keeps the planned gap exact.
  const obstacle = makeThing(state, pickKind(state), WORLD_W + 8 + state.untilSpawn);
  state.things.push(obstacle);
  const gap = minGapPx(speedAt(state.time + LOOKAHEAD_S)) + random(state) * state.speed * 0.7;
  if (state.time > 4 && random(state) < 0.22) {
    const tokenX = obstacle.x + obstacle.w + gap / 2 - TOKEN_SIZE / 2;
    state.things.push(makeThing(state, 'token', tokenX));
  }
  state.untilSpawn += obstacle.w + gap;
}

export function heroBox(hero: Hero): Box {
  const w = hero.ducking ? DUCK_W : HERO_W;
  const h = hero.ducking ? DUCK_H : HERO_H;
  return { x: HERO_X, y: hero.y, w, h };
}

// Hitboxes are a little smaller than the art (bigger for tokens) so near misses feel fair.
function inset(box: Box, dx: number, dy: number): Box {
  return { x: box.x + dx, y: box.y + dy, w: box.w - 2 * dx, h: box.h - 2 * dy };
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function thingHitbox(thing: Thing): Box {
  if (thing.kind === 'token') return inset(thing, -3, -3);
  if (thing.kind === 'dice') return inset(thing, 3, 3);
  return inset(thing, 2, 1);
}

function collide(state: GameState): void {
  const hero = inset(heroBox(state.hero), 4, 2);
  for (const thing of state.things) {
    if (!overlaps(hero, thingHitbox(thing))) continue;
    if (thing.kind === 'token') {
      state.bonus += TOKEN_BONUS;
      state.lastPickup = state.time;
      state.things = state.things.filter((other) => other !== thing);
      return;
    }
    state.status = 'over';
    state.overTime = 0;
    return;
  }
}
