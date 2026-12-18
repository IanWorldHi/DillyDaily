import {
  WORLD_H,
  WORLD_W,
  createGame,
  endRun,
  pause,
  resume,
  score,
  startRun,
  step,
  type GameState,
  type Input,
} from './engine';
import { DEFAULT_PALETTE, formatScore, readPalette, render, type Palette } from './render';

export interface ArcadeOptions {
  canvas: HTMLCanvasElement;
  /** Element carrying the theme custom properties. */
  themeRoot: Element;
  getHigh: () => number;
  onRunEnd: (score: number) => void;
  /** Short status text for a screen-reader live region. */
  announce: (message: string) => void;
  seed: number;
}

export interface ArcadeController {
  /** Returns true when the key belongs to the game (caller should preventDefault). */
  keyDown(key: string, repeat: boolean): boolean;
  keyUp(key: string): boolean;
  pointerDown(): void;
  pointerUp(): void;
  /** Pauses a running game (focus lost, tab hidden). */
  suspend(): void;
  /** Ends and reports a run in progress (the popup is closing). */
  finish(): void;
  refreshTheme(): void;
  /** Redraws without advancing (e.g. after web fonts load). */
  redraw(): void;
  destroy(): void;
}

const JUMP_KEYS = new Set([' ', 'ArrowUp', 'w', 'W']);
const DUCK_KEYS = new Set(['ArrowDown', 's', 'S']);
const PAUSE_KEYS = new Set(['p', 'P', 'Escape']);

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createArcade(options: ArcadeOptions): ArcadeController {
  const { canvas, themeRoot } = options;
  const ctx = canvas.getContext('2d');
  let state: GameState = createGame(options.seed);
  let palette: Palette = DEFAULT_PALETTE;
  let reducedMotion = prefersReducedMotion();
  let newBestAt: number | null = null;
  let bestAtStart = 0;
  let reported = false;
  let frame = 0;
  let lastTime: number | null = null;
  let destroyed = false;
  const held = { jump: false, duck: false };
  let jumpPressed = false;

  function setupCanvas(): void {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(WORLD_W * dpr);
    canvas.height = Math.round(WORLD_H * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(): void {
    if (!ctx) return;
    render(ctx, state, palette, { high: options.getHigh(), newBestAt, reducedMotion });
  }

  function report(): void {
    if (reported) return;
    reported = true;
    options.onRunEnd(score(state));
  }

  function announceOver(): void {
    const final = score(state);
    const best = final > bestAtStart && bestAtStart > 0 ? ' New best!' : '';
    options.announce(`Game over. Score ${formatScore(final)}.${best} Press Space to retry.`);
  }

  function animating(): boolean {
    // Keep ticking briefly after game over for the end effects and restart delay.
    return state.status === 'running' || (state.status === 'over' && state.overTime < 0.5);
  }

  function onFrame(now: number): void {
    frame = 0;
    if (destroyed) return;
    const dt = lastTime === null ? 0 : now - lastTime;
    lastTime = now;
    const wasRunning = state.status === 'running';
    step(state, { jumpPressed, jumpHeld: held.jump, duck: held.duck } satisfies Input, dt);
    jumpPressed = false;
    if (bestAtStart > 0 && newBestAt === null && score(state) > bestAtStart) newBestAt = state.time;
    if (wasRunning && state.status === 'over') {
      report();
      announceOver();
    }
    draw();
    if (animating()) frame = requestAnimationFrame(onFrame);
  }

  function ensureLoop(): void {
    if (frame || destroyed || !animating()) return;
    lastTime = null;
    frame = requestAnimationFrame(onFrame);
  }

  function stopLoop(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function begin(): void {
    const next = startRun(state);
    if (next.status !== 'running') return;
    state = next;
    newBestAt = null;
    reported = false;
    bestAtStart = options.getHigh();
    reducedMotion = prefersReducedMotion();
    palette = readPalette(themeRoot);
    ensureLoop();
    draw();
    options.announce('Running. Space to jump, Down to duck, P to pause.');
  }

  function press(): void {
    if (state.status === 'running') jumpPressed = true;
    else if (state.status === 'paused') togglePause();
    else begin();
  }

  function togglePause(): void {
    if (state.status === 'running') pause(state);
    else if (state.status === 'paused') resume(state);
    else return;
    held.jump = false;
    held.duck = false;
    if (state.status === 'paused') stopLoop();
    else ensureLoop();
    draw();
    options.announce(
      state.status === 'paused' ? 'Paused. Press P or Space to resume.' : 'Running.',
    );
  }

  setupCanvas();
  palette = readPalette(themeRoot);
  draw();

  return {
    keyDown(key, repeat) {
      if (JUMP_KEYS.has(key)) {
        held.jump = true;
        if (!repeat) press();
        return true;
      }
      if (key === 'Enter') {
        if (state.status === 'running') return false;
        if (!repeat) press();
        return true;
      }
      if (DUCK_KEYS.has(key)) {
        held.duck = true;
        return true;
      }
      if (PAUSE_KEYS.has(key)) {
        if (!repeat && (state.status === 'running' || state.status === 'paused')) togglePause();
        return true;
      }
      return false;
    },
    keyUp(key) {
      if (JUMP_KEYS.has(key)) held.jump = false;
      else if (DUCK_KEYS.has(key)) held.duck = false;
      else return false;
      return true;
    },
    pointerDown() {
      held.jump = true;
      press();
    },
    pointerUp() {
      held.jump = false;
    },
    suspend() {
      held.jump = false;
      held.duck = false;
      if (state.status === 'running') togglePause();
    },
    finish() {
      if (state.status !== 'running' && state.status !== 'paused') return;
      if (score(state) > 0) report();
      else reported = true;
      endRun(state);
      draw();
      ensureLoop();
    },
    refreshTheme() {
      palette = readPalette(themeRoot);
      draw();
    },
    redraw: draw,
    destroy() {
      if (state.status === 'running' || state.status === 'paused') {
        if (score(state) > 0) report();
      }
      destroyed = true;
      stopLoop();
    },
  };
}
