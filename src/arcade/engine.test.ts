import { describe, expect, it } from 'vitest';
import { PHASE_SHIELD_S, findBoss, phaseFor, spawnBoss } from './boss';
import { spawnEnemy } from './enemies';
import {
  BOMB_INVULN_S,
  BULLET_HIT_SCALE,
  COMBO_HOLD_S,
  FOCUS_SPEED,
  GRAZE_POINTS,
  GRAZE_R,
  GRAZE_WILD,
  HITBOX_R,
  HIT_INVULN_S,
  MAX_BULLETS,
  MAX_BULLET_SPEED,
  MAX_ENEMIES,
  MAX_FRAME_S,
  MAX_PARTICLES,
  MAX_PICKUPS,
  MAX_POWER,
  MAX_SHOTS,
  NO_INPUT,
  PLAYER_MIN_Y,
  PLAYER_SPEED,
  RESTART_DELAY_S,
  SAFE_SPAWN_R,
  STEP_S,
  TELEGRAPH_S,
  WILD_MAX,
  WORLD_W,
  canRestart,
  createGame,
  dropPickup,
  endRun,
  maxLives,
  pause,
  resume,
  score,
  startRun,
  step,
  take,
  type Bullet,
  type Enemy,
  type GameState,
  type Input,
} from './engine';
import { WALL_GAP, radial, wall } from './patterns';
import { FULL_HOUSE_BONUS, isFullHouse, perkRows, perksSummary } from './perks';
import { shipPosition } from './render';
import { botInput } from './testing/bot';
import { BANNER_S, difficultyOf, isBossWave, startWave } from './waves';

const TICK_MS = STEP_S * 1000 + 1e-9;
const FRAME_MS = 1000 / 60;

function input(extra: Partial<Input> = {}): Input {
  return { ...NO_INPUT, ...extra };
}

/** A running game with no waves: only what the test puts on the table. */
function arena(seed = 7): GameState {
  const state = startRun(createGame(seed));
  state.planN = 0;
  state.waveStage = 'clear';
  state.breather = Number.POSITIVE_INFINITY;
  return state;
}

function ticks(state: GameState, n: number, inp: Input = NO_INPUT): GameState {
  for (let i = 0; i < n; i++) step(state, i === 0 ? inp : { ...inp, bomb: false }, TICK_MS);
  return state;
}

function seconds(s: number): number {
  return Math.round(s / STEP_S);
}

/** Puts a bullet straight onto the table, bypassing the spawn rules. */
function place(state: GameState, x: number, y: number, vx = 0, vy = 0, r = 4): Bullet {
  const b = take(state.bullets)!;
  Object.assign(b, {
    x,
    y,
    vx,
    vy,
    r,
    shape: 'chip',
    tint: 0,
    accel: 0,
    curve: 0,
    age: 0,
    grazed: false,
    aimed: false,
  });
  return b;
}

function enemies(state: GameState): Enemy[] {
  return state.enemies.items.slice(0, state.enemies.n);
}

/** Plays with the dodging bot until `seconds` pass or the run ends; calls `each` every frame. */
function botRun(seed: number, secs: number, each?: (state: GameState) => void): GameState {
  const state = startRun(createGame(seed));
  const inp = input();
  for (let t = 0; t < secs && state.status === 'running'; t += 1 / 60) {
    step(state, botInput(state, inp), FRAME_MS);
    each?.(state);
  }
  return state;
}

describe('runs', () => {
  it('is deterministic for a seed and inputs', () => {
    const a = botRun(42, 60);
    const b = botRun(42, 60);
    expect(score(a)).toBe(score(b));
    expect(a.rng).toBe(b.rng);
    expect([a.player.x, a.player.y, a.bullets.n, a.wave]).toEqual([
      b.player.x,
      b.player.y,
      b.bullets.n,
      b.wave,
    ]);
    const c = botRun(43, 60);
    expect([score(c), c.rng]).not.toEqual([score(a), a.rng]);
  });

  it('starts on the title, runs, and can restart only after a short delay', () => {
    const state = createGame(1);
    expect(state.status).toBe('ready');
    const running = startRun(state);
    expect(running.status).toBe('running');
    expect(running.wave).toBe(1);
    endRun(running);
    expect(running.status).toBe('over');
    expect(canRestart(running)).toBe(false);
    step(running, NO_INPUT, RESTART_DELAY_S * 1000 + 50);
    for (let i = 0; i < 20; i++) step(running, NO_INPUT, 100);
    expect(canRestart(running)).toBe(true);
    const next = startRun(running);
    expect(next).not.toBe(running);
    expect([next.status, next.score, next.player.lives]).toEqual(['running', 0, 3]);
  });

  it('pause halts time; resume continues', () => {
    const state = startRun(createGame(3));
    ticks(state, seconds(3));
    const before = JSON.stringify([state.time, state.player, state.bullets.n, state.score]);
    pause(state);
    for (let i = 0; i < 300; i++) step(state, input({ moveX: 1 }), FRAME_MS);
    expect(JSON.stringify([state.time, state.player, state.bullets.n, state.score])).toBe(before);
    resume(state);
    ticks(state, 12);
    expect(state.time).toBeGreaterThan(3);
  });

  it('clamps a huge frame to MAX_FRAME_S', () => {
    const state = arena();
    step(state, NO_INPUT, 60_000);
    expect(state.time).toBeLessThanOrEqual(MAX_FRAME_S + 1e-9);
    expect(state.time).toBeGreaterThan(MAX_FRAME_S - 2 * STEP_S);
  });

  it('an idle player dies within 30 s but scores (keeps the e2e test fast)', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const state = startRun(createGame(seed));
      let t = 0;
      while (state.status === 'running' && t < 30) {
        step(state, NO_INPUT, FRAME_MS);
        t += 1 / 60;
      }
      expect(state.status).toBe('over');
      expect(score(state)).toBeGreaterThan(0);
    }
  });

  it('survives long bot runs on several seeds with bounded pools and sane state', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let lastScore = 0;
      let maxBullets = 0;
      const state = botRun(seed, 180, (s) => {
        maxBullets = Math.max(maxBullets, s.bullets.n);
        expect(s.score).toBeGreaterThanOrEqual(lastScore);
        lastScore = s.score;
        expect(s.events.length).toBeLessThan(50);
      });
      expect(maxBullets).toBeLessThanOrEqual(MAX_BULLETS);
      expect(state.shots.n).toBeLessThanOrEqual(MAX_SHOTS);
      expect(state.enemies.n).toBeLessThanOrEqual(MAX_ENEMIES);
      expect(state.pickups.n).toBeLessThanOrEqual(MAX_PICKUPS);
      expect(state.particles.n).toBeLessThanOrEqual(MAX_PARTICLES);
      expect(Number.isFinite(state.score)).toBe(true);
      for (const b of state.bullets.items.slice(0, state.bullets.n))
        expect(Number.isFinite(b.x + b.y + b.vx + b.vy)).toBe(true);
      expect(Number.isFinite(state.player.x + state.player.y)).toBe(true);
      // A decent (bot) player gets through the opening waves.
      expect(state.wave).toBeGreaterThanOrEqual(4);
    }
  });

  it('reaches the first boss in roughly 60-90 s for a decent player', () => {
    for (const seed of [1, 2, 3]) {
      let bossAt = -1;
      let t = 0;
      botRun(seed, 120, (s) => {
        t += 1 / 60;
        if (bossAt < 0 && s.events.includes('boss')) bossAt = t;
      });
      expect(bossAt).toBeGreaterThan(55);
      expect(bossAt).toBeLessThan(95);
    }
  });
});

describe('player', () => {
  it('moves at full speed, slower in focus, and normalises diagonals', () => {
    const state = arena();
    const right = input({ moveX: 1 });
    ticks(state, seconds(0.1), right); // up to speed
    const x0 = state.player.x;
    ticks(state, seconds(0.4), right);
    expect(state.player.x - x0).toBeCloseTo(PLAYER_SPEED * 0.4, 0);
    const left = input({ moveX: -1, focus: true });
    ticks(state, seconds(0.1), left);
    const x1 = state.player.x;
    ticks(state, seconds(0.5), left);
    expect(x1 - state.player.x).toBeCloseTo(FOCUS_SPEED * 0.5, 0);
    expect(state.player.focus).toBe(true);

    const diag = arena();
    const upRight = input({ moveX: 1, moveY: -1 });
    ticks(diag, seconds(0.1), upRight);
    const [dx0, dy0] = [diag.player.x, diag.player.y];
    ticks(diag, seconds(0.3), upRight);
    const moved = Math.hypot(diag.player.x - dx0, diag.player.y - dy0);
    expect(moved).toBeCloseTo(PLAYER_SPEED * 0.3, 0);
  });

  it('eases up to speed so taps make fine adjustments, and stops dead on release', () => {
    const state = arena();
    const p = state.player;
    const x0 = p.x;
    ticks(state, 1, input({ moveX: 1 }));
    expect(p.x - x0).toBeGreaterThan(0);
    expect(p.x - x0).toBeLessThan(1);
    ticks(state, seconds(0.1) - 1, input({ moveX: 1 }));
    expect(p.keyVX).toBeGreaterThanOrEqual(PLAYER_SPEED * 0.95);
    const x1 = p.x;
    ticks(state, 1);
    expect(p.x).toBe(x1);
    expect(p.keyVX).toBe(0);
    // Reversing starts from rest too, never sliding the old way.
    ticks(state, seconds(0.1), input({ moveX: 1 }));
    const x2 = p.x;
    ticks(state, 1, input({ moveX: -1 }));
    expect(p.x).toBeLessThan(x2);
    expect(x2 - p.x).toBeLessThan(1);
  });

  it('records the position before each tick, for drawing between ticks', () => {
    const state = arena();
    ticks(state, seconds(0.1), input({ moveX: 1 }));
    const p = state.player;
    expect(p.prevX).toBeLessThan(p.x);
    const [drawX] = shipPosition(state);
    expect(drawX).toBeGreaterThanOrEqual(p.prevX);
    expect(drawX).toBeLessThanOrEqual(p.x);
    state.acc = STEP_S / 2;
    expect(shipPosition(state)[0]).toBeCloseTo((p.prevX + p.x) / 2, 6);
  });

  it('stays on the lower table', () => {
    const state = arena();
    ticks(state, seconds(4), input({ moveX: -1, moveY: -1 }));
    expect(state.player.y).toBe(PLAYER_MIN_Y);
    expect(state.player.x).toBeGreaterThan(0);
  });

  it('eases towards a pointer target without exceeding its speed cap', () => {
    const state = arena();
    const start = state.player.x;
    const target = input({ pointer: true, targetX: start + 100, targetY: state.player.y });
    ticks(state, 1, target);
    const first = state.player.x - start;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(PLAYER_SPEED * 1.6 * STEP_S + 1e-6);
    ticks(state, seconds(2), target);
    expect(state.player.x).toBeCloseTo(start + 100, 0);
  });

  it('fires more barrels with each power level and a tighter stream in focus', () => {
    const volley = (power: number, focus: boolean): number => {
      const state = arena();
      state.player.power = power;
      ticks(state, 1, input({ focus }));
      return state.shots.n;
    };
    expect([1, 2, 3, 4].map((p) => volley(p, false))).toEqual([2, 4, 6, 8]);
    expect([1, 2, 3, 4].map((p) => volley(p, true))).toEqual([2, 3, 4, 5]);
  });
});

describe('hits, grazes and the Wild Card', () => {
  it('has a tiny hitbox: a bullet over the sprite but outside the hitbox only grazes', () => {
    const state = arena();
    const p = state.player;
    // 6 px from the centre is well inside the 18 px wide card sprite.
    const b = place(state, p.x + 6, p.y, 0, 0, 2);
    expect(6).toBeGreaterThan(HITBOX_R + b.r * BULLET_HIT_SCALE);
    ticks(state, 3);
    expect(p.lives).toBe(3);
    expect(state.grazes).toBe(1);

    place(state, p.x + 1, p.y, 0, 0, 2);
    ticks(state, 1);
    expect(p.lives).toBe(2);
  });

  it('lets the ship weave within 5 px of a mid-size bullet', () => {
    const state = arena();
    const p = state.player;
    place(state, p.x + 5, p.y, 0, 0, 4);
    ticks(state, 3);
    expect(p.lives).toBe(3);
    expect(state.grazes).toBe(1);
  });

  it('scores a graze once per bullet and fills WILD', () => {
    const state = arena();
    const p = state.player;
    // A bullet passing GRAZE_R / 2 to the side of the hitbox.
    place(state, p.x + GRAZE_R / 2 + 4, p.y - 60, 0, 120, 4);
    ticks(state, seconds(1.2));
    expect(state.grazes).toBe(1);
    expect(state.score).toBe(GRAZE_POINTS);
    expect(state.wild).toBe(GRAZE_WILD);
    expect(p.lives).toBe(3);
  });

  it('a hit costs a heart, a power level and the combo, then grants i-frames', () => {
    const state = arena();
    const p = state.player;
    p.power = 3;
    state.combo = 4;
    place(state, p.x, p.y);
    ticks(state, 1);
    expect([p.lives, p.power, state.combo]).toEqual([2, 2, 1]);
    expect(p.invuln).toBeCloseTo(HIT_INVULN_S, 1);
    expect(state.events).toContain('hit');

    // During i-frames another bullet passes through.
    ticks(state, seconds(0.5));
    place(state, p.x, p.y);
    ticks(state, 2);
    expect(p.lives).toBe(2);
    state.bullets.n = 0;

    // After them, it lands; the third hit ends the run.
    ticks(state, seconds(HIT_INVULN_S));
    place(state, p.x, p.y);
    ticks(state, 1);
    expect(p.lives).toBe(1);
    state.bullets.n = 0;
    ticks(state, seconds(HIT_INVULN_S + 0.2));
    place(state, p.x, p.y);
    ticks(state, 1);
    expect(p.lives).toBe(0);
    expect(state.status).toBe('over');
    expect(state.events).toContain('over');
  });

  it('power never drops below 1', () => {
    const state = arena();
    place(state, state.player.x, state.player.y);
    ticks(state, 1);
    expect(state.player.power).toBe(1);
  });

  it('collecting a power card raises the shot level up to 4, then pays a bonus', () => {
    const state = arena();
    const p = state.player;
    for (let level = 2; level <= MAX_POWER; level++) {
      dropPickup(state, 'power', p.x, p.y - 4, 0, 0, false, 1000);
      ticks(state, 2);
      expect(p.power).toBe(level);
    }
    const before = state.score;
    dropPickup(state, 'power', p.x, p.y - 4, 0, 0, false, 1000);
    ticks(state, 2);
    expect(p.power).toBe(MAX_POWER);
    expect(state.score).toBe(before + 1000);
  });

  it('the Wild Card clears every bullet into XP and grants invulnerability', () => {
    const state = arena();
    const p = state.player;
    for (let i = 0; i < 40; i++) place(state, 20 + i * 7, 40 + (i % 5) * 30, 0, 10);
    ticks(state, 1, input({ bomb: true }));
    expect(state.bullets.n).toBe(40); // not full yet: nothing happens
    expect(state.bomb.active).toBe(false);

    state.wild = WILD_MAX;
    ticks(state, 1, input({ bomb: true }));
    expect(state.events).toContain('bomb');
    expect(state.wild).toBe(0);
    expect(p.invuln).toBeGreaterThan(BOMB_INVULN_S - 0.1);
    ticks(state, seconds(1));
    expect(state.bullets.n).toBe(0);
    // The converted XP flies to the player and pays out.
    expect(state.pickups.n + state.score).toBeGreaterThan(0);
    ticks(state, seconds(2));
    expect(state.score).toBeGreaterThan(0);
  });

  it('XP drifts down normally and is pulled in while focusing', () => {
    const state = arena();
    const p = state.player;
    dropPickup(state, 'xp', p.x + 80, p.y - 80, 0, 0, false, 50);
    ticks(state, seconds(0.5));
    expect(state.score).toBe(0);
    ticks(state, seconds(1.5), input({ focus: true }));
    expect(state.score).toBe(50);
  });
});

describe('combo', () => {
  function killSpade(state: GameState): void {
    const e = spawnEnemy(state, 'spade', 'column', state.player.x, 160, state.player.x, 160, 0)!;
    e.hp = 0.5;
    const kills = state.kills;
    for (let i = 0; i < 120 && state.kills === kills; i++) ticks(state, 1);
  }

  it('rises with kills, multiplies points, and decays without kills', () => {
    const state = arena();
    for (let i = 0; i < 8; i++) killSpade(state);
    expect(state.kills).toBe(8);
    expect(Math.floor(state.combo)).toBe(3);
    const before = state.score;
    killSpade(state);
    expect(state.score - before).toBeGreaterThanOrEqual(100 * 3);
    ticks(state, seconds(COMBO_HOLD_S - 0.5));
    expect(Math.floor(state.combo)).toBeGreaterThanOrEqual(3);
    ticks(state, seconds(4));
    expect(state.combo).toBe(1);
    expect(state.maxCombo).toBeGreaterThanOrEqual(3);
  });
});

describe('waves and The Dealer', () => {
  function planned(wave: number): { enemies: number; kinds: Set<string> } {
    const state = startRun(createGame(11));
    startWave(state, wave);
    const kinds = new Set<string>();
    let total = 0;
    for (const g of state.plan.slice(0, state.planN)) {
      total += g.count;
      kinds.add(g.kind);
    }
    return { enemies: total, kinds };
  }

  it('escalates: more enemies and more suits as waves go on', () => {
    expect(difficultyOf(1)).toBe(0);
    expect(difficultyOf(3)).toBe(2);
    expect(difficultyOf(5)).toBe(3);
    const w1 = planned(1);
    const w3 = planned(3);
    const w6 = planned(6);
    const w11 = planned(11);
    expect(w3.enemies).toBeGreaterThan(w1.enemies);
    expect(w6.enemies).toBeGreaterThan(w3.enemies);
    expect(w11.enemies).toBeGreaterThanOrEqual(w6.enemies);
    expect(w1.kinds.has('club')).toBe(false);
    expect(w3.kinds.has('club')).toBe(true);
  });

  it('every fourth wave is The Dealer', () => {
    expect([1, 2, 3, 4, 8, 9].map(isBossWave)).toEqual([false, false, false, true, true, false]);
    const state = startRun(createGame(5));
    startWave(state, 4);
    ticks(state, seconds(BANNER_S + 0.1));
    expect(findBoss(state)).not.toBeNull();
  });

  it('changes phase at the HP thresholds, clearing bullets into XP', () => {
    expect([phaseFor(100, 100), phaseFor(66, 100), phaseFor(33, 100)]).toEqual([0, 1, 2]);
    const state = arena();
    const boss = spawnBoss(state)!;
    ticks(state, seconds(3));
    expect(boss.mode).toBe(1);
    expect(boss.phase).toBe(0);
    for (let i = 0; i < 20; i++) place(state, 20 + i * 14, 200, 0, 5);
    boss.hp = boss.maxHp * 0.6;
    ticks(state, 1);
    expect(boss.phase).toBe(1);
    expect(state.events).toContain('phase');
    expect(boss.shield).toBeGreaterThan(PHASE_SHIELD_S - 0.1);
    expect(state.bullets.n).toBe(0);
    expect(state.pickups.n).toBeGreaterThanOrEqual(20);
    boss.hp = boss.maxHp * 0.2;
    ticks(state, 1);
    expect(boss.phase).toBe(2);
  });

  it('beating The Dealer loops the game harder and restores a heart', () => {
    const state = arena();
    state.player.lives = 2;
    const boss = spawnBoss(state)!;
    const firstHp = boss.maxHp;
    ticks(state, seconds(3));
    boss.phase = 2;
    boss.hp = 0.5;
    ticks(state, seconds(0.5));
    expect(findBoss(state)).toBeNull();
    expect(state.loop).toBe(1);
    expect(state.player.lives).toBe(3);
    expect(state.score).toBeGreaterThanOrEqual(5000);
    const next = spawnBoss(state)!;
    expect(next.maxHp).toBeGreaterThan(firstHp);
  });
});

describe('fairness', () => {
  it('telegraphs every aimed attack before it fires', () => {
    for (const seed of [1, 2, 3]) {
      // Per enemy slot: when its current telegraph started and when it last ended.
      const warnStart = new Map<Enemy, number>();
      const lastWarn = new Map<Enemy, { from: number; to: number }>();
      let aimedSeen = 0;
      const state = startRun(createGame(seed));
      const inp = input();
      while (state.time < 120 && state.status === 'running') {
        const before = enemies(state).map((e) => ({ e, x: e.x, y: e.y, age: e.age }));
        step(state, botInput(state, inp), TICK_MS);
        const alive = new Set(enemies(state));
        // Enemies gone this tick (a reused pool slot restarts its age).
        const gone = before.filter(({ e, age }) => !alive.has(e) || e.age < age);
        for (const e of enemies(state)) {
          if (e.warn > 0 && !warnStart.has(e)) warnStart.set(e, state.time);
          if (e.warn <= 0 && warnStart.has(e)) {
            lastWarn.set(e, { from: warnStart.get(e)!, to: state.time });
            warnStart.delete(e);
          }
        }
        for (const b of state.bullets.items.slice(0, state.bullets.n)) {
          if (!b.aimed || b.age > STEP_S * 1.5) continue;
          // Some enemy right by the new bullet must have just finished a full telegraph. (Skipped
          // when an enemy beside it was destroyed in the same tick: that may have been the
          // shooter, and a neighbour in its formation would wrongly be held to account.)
          const near = (x: number, y: number): boolean => Math.hypot(x - b.x, y - b.y) < 45;
          const nearby = enemies(state).filter((e) => near(e.x, e.y));
          if (nearby.length === 0 || gone.some((g) => near(g.x, g.y))) continue;
          aimedSeen++;
          const telegraphed = nearby.some((e) => {
            const w = lastWarn.get(e);
            return !!w && w.to - w.from >= TELEGRAPH_S - 0.05 && state.time - w.to < 0.8;
          });
          expect(telegraphed).toBe(true);
        }
      }
      expect(aimedSeen).toBeGreaterThan(10);
    }
  });

  it('never spawns bullets or enemies on top of the player', () => {
    for (const seed of [1, 2, 3]) {
      const seen = new Set<Enemy>();
      botRun(seed, 120, (state) => {
        const p = state.player;
        for (const b of state.bullets.items.slice(0, state.bullets.n)) {
          if (b.age > 1 / 60 + 1e-9) continue;
          const travelled = (MAX_BULLET_SPEED + PLAYER_SPEED * 1.6) / 60;
          expect(Math.hypot(b.x - p.x, b.y - p.y)).toBeGreaterThan(SAFE_SPAWN_R - travelled);
        }
        for (const e of enemies(state)) {
          if (seen.has(e) && e.age > 0.05) continue;
          seen.add(e);
          if (e.age <= 1 / 60 + 1e-9) expect(e.y).toBeLessThan(PLAYER_MIN_Y - 40);
        }
      });
    }
  });

  it('refuses to fire a bullet inside the safe radius', () => {
    const state = arena();
    const p = state.player;
    radial(state, p.x, p.y - SAFE_SPAWN_R + 5, 16, 0, 80, 'chip', 0, 4);
    expect(state.bullets.n).toBe(0);
    radial(state, p.x, p.y - SAFE_SPAWN_R - 5, 16, 0, 80, 'chip', 0, 4);
    expect(state.bullets.n).toBe(16);
  });

  it('caps bullet speed and the bullet count', () => {
    const state = arena();
    radial(state, WORLD_W / 2, 40, 8, 0, 9999, 'chip', 0, 4);
    for (const b of state.bullets.items.slice(0, state.bullets.n))
      expect(Math.hypot(b.vx, b.vy)).toBeLessThanOrEqual(MAX_BULLET_SPEED + 1e-6);
    for (let i = 0; i < 100; i++) radial(state, WORLD_W / 2, 40, 12, i, 50, 'chip', 0, 4);
    expect(state.bullets.n).toBe(MAX_BULLETS);
  });

  it('every card wall leaves a gap the ship fits through', () => {
    for (const gapX of [0, 60, WORLD_W / 2, 290, WORLD_W]) {
      const state = arena();
      state.player.y = 360;
      const center = wall(state, 120, gapX, 60, 0, 5.5);
      const xs = state.bullets.items
        .slice(0, state.bullets.n)
        .map((b) => b.x)
        .sort((a, b) => a - b);
      let widest = 0;
      for (let i = 1; i < xs.length; i++) widest = Math.max(widest, xs[i]! - xs[i - 1]!);
      widest = Math.max(widest, xs[0]!, WORLD_W - xs[xs.length - 1]!);
      expect(widest - 2 * 5.5).toBeGreaterThanOrEqual(WALL_GAP - 1);
      expect(center).toBeGreaterThan(WALL_GAP / 2);
      expect(center).toBeLessThan(WORLD_W - WALL_GAP / 2);
    }
  });

  it('keeps the first 20 seconds gentle', () => {
    let peak = 0;
    const state = startRun(createGame(9));
    const inp = input();
    for (let t = 0; t < 20; t += 1 / 60) {
      step(state, botInput(state, inp), FRAME_MS);
      peak = Math.max(peak, state.bullets.n);
    }
    expect(state.wave).toBe(1);
    expect(peak).toBeLessThan(60);
  });
});

describe('daily perks', () => {
  const run = (cleared: number, total = 5) => startRun(createGame(4, { cleared, total }));

  it('starts plain with no dailies cleared', () => {
    const state = run(0);
    expect(state.player.power).toBe(1);
    expect(state.player.lives).toBe(3);
    expect(state.wild).toBe(0);
    state.score = 1000;
    expect(score(state)).toBe(1000);
  });

  it('adds a perk per cleared daily: power, then Wild Card, then a heart', () => {
    expect(run(1).player.power).toBe(2);
    expect(run(1).wild).toBe(0);
    expect(run(2).wild).toBe(WILD_MAX);
    expect(run(2).player.lives).toBe(3);
    expect(run(3).player.lives).toBe(4);
    expect(maxLives(run(3))).toBe(4);
  });

  it('pays the full-house bonus only with every tracked daily cleared', () => {
    const almost = run(4, 5);
    almost.score = 1001;
    expect(score(almost)).toBe(1001);
    const full = run(2, 2);
    full.score = 1001;
    expect(score(full)).toBe(Math.round(1001 * FULL_HOUSE_BONUS));
    expect(isFullHouse({ cleared: 0, total: 0 })).toBe(false);
  });

  it('keeps the perks for the next run after game over', () => {
    const state = run(3);
    state.status = 'over';
    state.overTime = RESTART_DELAY_S;
    const next = startRun(state);
    expect(next).not.toBe(state);
    expect(next.player.lives).toBe(4);
    expect(next.player.power).toBe(2);
  });

  it('lists the ladder for the title screen', () => {
    const rows = perkRows({ cleared: 2, total: 5 });
    expect(rows.map((r) => r.unlocked)).toEqual([true, true, false, false]);
    expect(rows[3]?.need).toBe('all 5');
    expect(perksSummary({ cleared: 0, total: 3 })).toMatch(/Clear a daily/);
    expect(perksSummary({ cleared: 2, total: 3 })).toMatch(/Power up.*Wild Card/);
  });
});
