import { describe, expect, it } from 'vitest';
import {
  CHIP_H,
  DICE_ELEVATION,
  DICE_SIZE,
  HERO_W,
  HERO_X,
  MAX_FRAME_S,
  MAX_SPEED,
  NO_INPUT,
  START_SPEED,
  TOKEN_BONUS,
  canRestart,
  createGame,
  endRun,
  minGapPx,
  pause,
  resume,
  score,
  speedAt,
  startRun,
  step,
  type GameState,
  type Input,
  type Thing,
} from './engine';

const FRAME = 1000 / 60;

function running(seed = 7): GameState {
  return startRun(createGame(seed));
}

function thing(kind: Thing['kind'], x: number, extra: Partial<Thing> = {}): Thing {
  if (kind === 'dice')
    return { id: 900, kind, x, y: DICE_ELEVATION, w: DICE_SIZE, h: DICE_SIZE, size: 0, ...extra };
  if (kind === 'token') return { id: 901, kind, x, y: 60, w: 16, h: 16, size: 0, ...extra };
  return { id: 902, kind, x, y: 0, w: 26, h: 3 * CHIP_H, size: 3, ...extra };
}

/** A running game with only the given things on the table and no new spawns. */
function arena(things: Thing[]): GameState {
  const state = running();
  state.things = things;
  state.untilSpawn = Number.POSITIVE_INFINITY;
  return state;
}

function run(state: GameState, input: Input, frames: number): GameState {
  for (let i = 0; i < frames; i++)
    step(state, i === 0 ? input : { ...input, jumpPressed: false }, FRAME);
  return state;
}

function peakJump(input: Input): { peak: number; landed: boolean } {
  const state = arena([]);
  let peak = 0;
  step(state, input, FRAME);
  for (let i = 0; i < 120; i++) {
    step(state, { ...input, jumpPressed: false }, FRAME);
    peak = Math.max(peak, state.hero.y);
  }
  return { peak, landed: state.hero.y === 0 && state.hero.vy === 0 };
}

/** Simple autopilot: jumps chips, ducks dice, ignores tokens. */
function botInput(state: GameState): Input {
  const front = HERO_X + HERO_W;
  const next = state.things
    .filter((t) => t.kind !== 'token' && t.x + t.w > HERO_X)
    .sort((a, b) => a.x - b.x)[0];
  if (!next) return NO_INPUT;
  const distance = next.x - front;
  if (next.kind === 'dice')
    return { jumpPressed: false, jumpHeld: false, duck: distance < state.speed * 0.2 };
  const jump = distance < state.speed * 0.1 && state.hero.y === 0;
  return { jumpPressed: jump, jumpHeld: state.hero.vy > 0, duck: false };
}

describe('createGame / startRun', () => {
  it('starts ready and only moves once running', () => {
    const state = createGame(1);
    expect(state.status).toBe('ready');
    step(state, NO_INPUT, 500);
    expect(state.time).toBe(0);
    startRun(state);
    expect(state.status).toBe('running');
    step(state, NO_INPUT, 50);
    expect(state.time).toBeGreaterThan(0);
  });

  it('waits a moment after game over before allowing a restart', () => {
    const state = endRun(running());
    expect(canRestart(state)).toBe(false);
    expect(startRun(state)).toBe(state);
    step(state, NO_INPUT, 100);
    step(state, NO_INPUT, 100);
    step(state, NO_INPUT, 100);
    step(state, NO_INPUT, 100);
    step(state, NO_INPUT, 100);
    const next = startRun(state);
    expect(next.status).toBe('running');
    expect(next.time).toBe(0);
    expect(score(next)).toBe(0);
  });
});

describe('determinism', () => {
  it('produces the same run for the same seed and inputs', () => {
    const play = (): GameState => {
      const state = running(1234);
      for (let i = 0; i < 2000 && state.status === 'running'; i++)
        step(state, botInput(state), FRAME);
      return state;
    };
    const a = play();
    const b = play();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(score(a)).toBeGreaterThan(0);
  });

  it('differs for different seeds', () => {
    const layout = (seed: number): string => {
      const state = running(seed);
      for (let i = 0; i < 60 * 20 && state.status === 'running'; i++)
        step(state, botInput(state), FRAME);
      return JSON.stringify(state.things);
    };
    expect(layout(1)).not.toBe(layout(2));
  });
});

describe('jumping', () => {
  it('lands back on the ground', () => {
    const { peak, landed } = peakJump({ jumpPressed: true, jumpHeld: true, duck: false });
    expect(peak).toBeGreaterThan(90);
    expect(landed).toBe(true);
  });

  it('jumps higher while the key is held', () => {
    const held = peakJump({ jumpPressed: true, jumpHeld: true, duck: false }).peak;
    const tap = peakJump({ jumpPressed: true, jumpHeld: false, duck: false });
    expect(tap.landed).toBe(true);
    expect(tap.peak).toBeGreaterThan(6 * CHIP_H);
    expect(held).toBeGreaterThan(tap.peak * 1.5);
  });

  it('buffers a press made just before landing', () => {
    const state = arena([]);
    step(state, { jumpPressed: true, jumpHeld: false, duck: false }, FRAME);
    while (state.hero.vy > 0 || state.hero.y > 8) step(state, NO_INPUT, 1000 / 120);
    step(state, { jumpPressed: true, jumpHeld: false, duck: false }, 1000 / 120);
    run(state, NO_INPUT, 3);
    expect(state.hero.vy).toBeGreaterThan(0);
  });

  it('falls faster when ducking in the air', () => {
    const fall = (duck: boolean): number => {
      const state = arena([]);
      step(state, { jumpPressed: true, jumpHeld: true, duck: false }, FRAME);
      let frames = 0;
      do {
        step(state, { jumpPressed: false, jumpHeld: false, duck }, FRAME);
        frames++;
      } while (state.hero.y > 0);
      return frames;
    };
    expect(fall(true)).toBeLessThan(fall(false));
  });
});

describe('collisions', () => {
  it('ends the run when the hero runs into chips', () => {
    const state = arena([thing('chips', HERO_X + 60)]);
    run(state, NO_INPUT, 60);
    expect(state.status).toBe('over');
  });

  it('jumping clears a chip stack', () => {
    const state = arena([thing('chips', HERO_X + HERO_W + 20, { size: 5, h: 5 * CHIP_H })]);
    run(state, { jumpPressed: true, jumpHeld: true, duck: false }, 60);
    expect(state.status).toBe('running');
  });

  it('dice hit a standing hero but pass over a ducking one', () => {
    const standing = arena([thing('dice', HERO_X + 60)]);
    run(standing, NO_INPUT, 60);
    expect(standing.status).toBe('over');

    const ducking = arena([thing('dice', HERO_X + 60)]);
    run(ducking, { jumpPressed: false, jumpHeld: false, duck: true }, 60);
    expect(ducking.status).toBe('running');
    expect(ducking.hero.ducking).toBe(true);
  });

  it('collects tokens for a bonus', () => {
    const state = arena([thing('token', HERO_X + 60, { y: 20 })]);
    const before = state.distance;
    run(state, NO_INPUT, 30);
    expect(state.status).toBe('running');
    expect(state.things).toHaveLength(0);
    expect(score(state)).toBe(Math.floor(state.distance / 10) + TOKEN_BONUS);
    expect(state.distance).toBeGreaterThan(before);
    expect(state.lastPickup).toBeGreaterThan(0);
  });
});

describe('speed', () => {
  it('ramps up smoothly and caps', () => {
    expect(speedAt(0)).toBe(START_SPEED);
    let prev = START_SPEED;
    for (let t = 0; t < 200; t += 0.5) {
      const s = speedAt(t);
      expect(s).toBeGreaterThanOrEqual(prev);
      expect(s - prev).toBeLessThan(5);
      prev = s;
    }
    expect(speedAt(1000)).toBe(MAX_SPEED);
  });

  it('speeds up during a run', () => {
    const state = arena([]);
    run(state, NO_INPUT, 600);
    expect(state.speed).toBeGreaterThan(START_SPEED);
  });
});

describe('fairness', () => {
  it('keeps every gap reactable and a simple bot survives a long run at all speeds', () => {
    for (const seed of [1, 99, 4242]) {
      const state = running(seed);
      const frames = 60 * 150;
      for (let i = 0; i < frames; i++) {
        step(state, botInput(state), FRAME);
        const ahead = state.things
          .filter((t) => t.kind !== 'token' && t.x + t.w > HERO_X)
          .sort((a, b) => a.x - b.x);
        for (let j = 1; j < ahead.length; j++) {
          const gap = ahead[j]!.x - (ahead[j - 1]!.x + ahead[j - 1]!.w);
          expect(gap).toBeGreaterThanOrEqual(minGapPx(state.speed));
        }
        if (state.status !== 'running') break;
      }
      expect(state.status, `seed ${seed} died at ${state.time.toFixed(1)}s`).toBe('running');
      expect(state.speed).toBe(MAX_SPEED);
    }
  });
});

describe('time', () => {
  it('pause halts time and resume continues', () => {
    const state = run(running(), NO_INPUT, 10);
    const t = state.time;
    pause(state);
    run(state, NO_INPUT, 60);
    expect(state.time).toBe(t);
    resume(state);
    run(state, NO_INPUT, 1);
    expect(state.time).toBeGreaterThan(t);
  });

  it('clamps a huge frame so a stalled tab does not teleport the run', () => {
    const state = arena([]);
    step(state, NO_INPUT, 10_000);
    expect(state.time).toBeLessThanOrEqual(MAX_FRAME_S + 1e-9);
  });

  it('runs fixed ticks and carries the remainder', () => {
    const state = arena([]);
    for (let i = 0; i < 10; i++) step(state, NO_INPUT, 4);
    expect(state.time).toBeCloseTo(4 / 120, 9);
    expect(state.acc).toBeGreaterThan(0);
  });

  it('ends a run early on request', () => {
    const state = run(running(), NO_INPUT, 30);
    endRun(state);
    expect(state.status).toBe('over');
    expect(score(state)).toBeGreaterThan(0);
  });
});
