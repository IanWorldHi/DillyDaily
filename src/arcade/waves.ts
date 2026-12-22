// Wave spawner. Each wave is planned from the seeded RNG when it starts: a list of enemy groups with
// spawn times. Waves escalate (more groups, more kinds, bigger formations); every fourth wave is
// The Dealer. Wave 1 is scripted to teach by doing: a harmless column to shoot, then dives.

import { spawnBoss } from './boss';
import { spawnEnemy } from './enemies';
import {
  WORLD_W,
  emit,
  random,
  type EnemyKind,
  type Formation,
  type GameState,
  type Group,
} from './world';

export const MAX_GROUPS = 16;
export const BREATHER_S = 2.2;
export const BOSS_BREATHER_S = 3.5;
/** Seconds the wave banner shows; the first group never spawns before it fades. */
export const BANNER_S = 1.8;

export function isBossWave(wave: number): boolean {
  return wave % 4 === 0;
}

/** Difficulty level of a normal wave: 0, 1, 2 for the first three, +3 for every Dealer beaten. */
export function difficultyOf(wave: number): number {
  const loop = Math.floor((wave - 1) / 4);
  return loop * 3 + Math.min(2, (wave - 1) % 4);
}

export function makeGroup(): Group {
  return {
    at: 0,
    kind: 'spade',
    formation: 'single',
    count: 1,
    gap: 0,
    x: 0,
    side: 1,
    spawned: 0,
    diff: 0,
  };
}

function addGroup(
  state: GameState,
  at: number,
  kind: EnemyKind,
  formation: Formation,
  count: number,
  gap: number,
  x: number,
  side: number,
  diff: number,
): void {
  if (state.planN >= MAX_GROUPS) return;
  const g = state.plan[state.planN++] as Group;
  g.at = at;
  g.kind = kind;
  g.formation = formation;
  g.count = count;
  g.gap = gap;
  g.x = x;
  g.side = side;
  g.spawned = 0;
  g.diff = diff;
}

function randomX(state: GameState, margin: number): number {
  return margin + random(state) * (WORLD_W - 2 * margin);
}

function planFirstWave(state: GameState): void {
  addGroup(state, 2.0, 'spade', 'column', 3, 0.5, WORLD_W / 2, 0, 0);
  addGroup(state, 5.0, 'spade', 'side', 4, 0.35, 0, -1, 0);
  addGroup(state, 8.5, 'spade', 'side', 4, 0.35, 0, 1, 0);
  addGroup(state, 12, 'heart', 'single', 1, 0, randomX(state, 90), 0, 0);
  addGroup(state, 15, 'spade', 'vee', 5, 0.12, WORLD_W / 2, 0, 0);
  addGroup(state, 18, 'heart', 'pair', 2, 0, WORLD_W / 2, 0, 0);
}

function pickKind(state: GameState, d: number): EnemyKind {
  const r = random(state);
  if (d >= 2 && r < 0.18 + 0.02 * Math.min(d, 8)) return 'club';
  if (d >= 1 && r < 0.42) return 'diamond';
  if (r < 0.64) return 'heart';
  return 'spade';
}

function addRandomGroup(state: GameState, at: number, kind: EnemyKind, d: number): number {
  const side = random(state) < 0.5 ? -1 : 1;
  switch (kind) {
    case 'spade': {
      const r = random(state);
      const formation: Formation = r < 0.4 ? 'side' : r < 0.75 ? 'vee' : 'dive';
      const count = 4 + Math.min(4, d) + (random(state) < 0.5 ? 1 : 0);
      addGroup(state, at, 'spade', formation, count, formation === 'vee' ? 0.12 : 0.3, 0, side, d);
      return 2.6;
    }
    case 'heart': {
      const pair = d >= 3 && random(state) < 0.5;
      addGroup(
        state,
        at,
        'heart',
        pair ? 'pair' : 'single',
        pair ? 2 : 1,
        0,
        randomX(state, 80),
        side,
        d,
      );
      return 3.2;
    }
    case 'diamond': {
      const row = d >= 4 && random(state) < 0.5;
      addGroup(state, at, 'diamond', row ? 'row' : 'pair', row ? 3 : 2, 0.2, 0, side, d);
      return 3.4;
    }
    default: {
      const pair = d >= 5 && random(state) < 0.4;
      addGroup(
        state,
        at,
        'club',
        pair ? 'pair' : 'single',
        pair ? 2 : 1,
        0,
        randomX(state, 90),
        side,
        d,
      );
      return 5.2;
    }
  }
}

function planWave(state: GameState): void {
  state.planN = 0;
  const wave = state.wave;
  if (isBossWave(wave)) {
    addGroup(state, BANNER_S, 'boss', 'single', 1, 0, WORLD_W / 2, 0, 0);
    return;
  }
  if (wave === 1) {
    planFirstWave(state);
    return;
  }
  const d = difficultyOf(wave);
  const duration = Math.min(26, 15 + 1.5 * d);
  let t = BANNER_S;
  // A new suit gets the stage to itself first.
  if (d === 1) t += addRandomGroup(state, t, 'diamond', d);
  if (d === 2) t += addRandomGroup(state, t, 'club', d);
  while (t < duration && state.planN < MAX_GROUPS) {
    const pause = addRandomGroup(state, t, pickKind(state, d), d);
    // From difficulty 3, groups sometimes overlap.
    if (d >= 1 && random(state) < 0.2 + 0.08 * d) {
      addRandomGroup(state, t + 0.8, pickKind(state, d), d);
    }
    t += Math.max(1.2, pause - 0.2 * d) + random(state) * 0.6;
  }
}

export function startWave(state: GameState, wave: number): void {
  state.wave = wave;
  state.waveClock = 0;
  state.waveStage = 'fight';
  planWave(state);
  emit(state, 'wave');
}

function spawnMember(state: GameState, g: Group, i: number): void {
  const n = g.count;
  switch (g.formation) {
    case 'column':
      spawnEnemy(state, g.kind, 'column', g.x, -14, g.x, -14, g.diff);
      return;
    case 'side': {
      const fromX = g.side < 0 ? -14 : WORLD_W + 14;
      const tx = g.side < 0 ? 40 + i * 52 : WORLD_W - 40 - i * 52;
      spawnEnemy(state, g.kind, 'side', fromX, 30, tx, 56 + (i % 2) * 22, g.diff);
      return;
    }
    case 'vee': {
      const offset = i - (n - 1) / 2;
      const tx = g.x + offset * 46;
      spawnEnemy(state, g.kind, 'vee', tx, -16, tx, 96 - Math.abs(offset) * 20, g.diff);
      return;
    }
    case 'dive': {
      const tx = randomX(state, 30);
      spawnEnemy(state, g.kind, 'dive', tx, -16, tx, 50 + random(state) * 60, g.diff);
      return;
    }
    case 'pair':
    case 'row': {
      if (g.kind === 'diamond') {
        const fromX = g.side < 0 ? -16 : WORLD_W + 16;
        const lane = WORLD_W / (n + 1);
        const tx = g.side < 0 ? lane * (i + 1) : WORLD_W - lane * (i + 1);
        spawnEnemy(state, g.kind, g.formation, fromX, 44 + i * 18, tx, 44 + i * 18, g.diff);
        return;
      }
      const tx = n === 1 ? g.x : 70 + (i * (WORLD_W - 140)) / (n - 1);
      spawnEnemy(state, g.kind, g.formation, tx, -18, tx, 70 + (i % 2) * 26, g.diff);
      return;
    }
    default: {
      const ty = g.kind === 'club' ? 92 : 80 + random(state) * 30;
      spawnEnemy(state, g.kind, 'single', g.x, -18, g.x, ty, g.diff);
    }
  }
}

function allSpawned(state: GameState): boolean {
  for (let i = 0; i < state.planN; i++) {
    const g = state.plan[i] as Group;
    if (g.spawned < g.count) return false;
  }
  return true;
}

/** Spawns due groups and moves between waves. Called once per tick. */
export function updateWaves(state: GameState, dt: number): void {
  if (state.waveStage === 'clear') {
    state.breather -= dt;
    if (state.breather <= 0) startWave(state, state.wave + 1);
    return;
  }
  state.waveClock += dt;
  for (let i = 0; i < state.planN; i++) {
    const g = state.plan[i] as Group;
    while (g.spawned < g.count && state.waveClock >= g.at + g.spawned * g.gap) {
      if (g.kind === 'boss') spawnBoss(state);
      else spawnMember(state, g, g.spawned);
      g.spawned++;
    }
  }
  if (state.enemies.n === 0 && allSpawned(state)) {
    state.waveStage = 'clear';
    state.breather = isBossWave(state.wave) ? BOSS_BREATHER_S : BREATHER_S;
  }
}
