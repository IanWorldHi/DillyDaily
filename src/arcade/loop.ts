import { PHASE_NAMES, findBoss } from './boss';
import {
  WORLD_H,
  WORLD_W,
  canRestart,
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
import type { DailyPerks } from './perks';
import {
  DEFAULT_PALETTE,
  deriveColors,
  formatScore,
  readPalette,
  render,
  type Colors,
} from './render';

export interface ArcadeOptions {
  canvas: HTMLCanvasElement;
  /** Element carrying the theme custom properties. */
  themeRoot: Element;
  getHigh: () => number;
  /** Today's daily perks; read when a run starts and when the title screen draws. */
  getPerks: () => DailyPerks;
  onRunEnd: (score: number) => void;
  /** Short status text for a screen-reader live region. */
  announce: (message: string) => void;
  seed: number;
}

export interface PointerInfo {
  id: number;
  button: number;
  clientX: number;
  clientY: number;
  /** 'mouse', 'touch' or 'pen'. */
  type: string;
}

export interface ArcadeController {
  /** Returns true when the key belongs to the game (caller should preventDefault). */
  keyDown(key: string, repeat: boolean): boolean;
  keyUp(key: string): boolean;
  pointerDown(pointer: PointerInfo): void;
  pointerMove(pointer: PointerInfo): void;
  pointerUp(pointer: PointerInfo): void;
  /** Pauses a running game (focus lost, tab hidden). */
  suspend(): void;
  /** Ends and reports a run in progress (the popup is closing). */
  finish(): void;
  refreshTheme(): void;
  /** Redraws without advancing (e.g. after web fonts load). */
  redraw(): void;
  destroy(): void;
}

type Dir = 'left' | 'right' | 'up' | 'down';
const DIRS: Record<string, Dir> = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
};
const PAUSE_KEYS = new Set(['p', 'escape']);
const DOUBLE_TAP_MS = 300;
/** Effects keep animating this long after game over (and the restart prompt lights up). */
const OVER_ANIM_S = 2.5;

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createArcade(options: ArcadeOptions): ArcadeController {
  const { canvas, themeRoot } = options;
  const ctx = canvas.getContext('2d');
  let state: GameState = createGame(options.seed);
  let colors: Colors = deriveColors(DEFAULT_PALETTE);
  let reducedMotion = prefersReducedMotion();
  let newBestAt: number | null = null;
  let bestAtStart = 0;
  let reported = false;
  let frame = 0;
  let lastTime: number | null = null;
  let destroyed = false;

  const held: Record<Dir, boolean> = { left: false, right: false, up: false, down: false };
  // Directions pressed since the last tick ran: a tap shorter than a frame still moves the ship.
  const tapped: Record<Dir, boolean> = { left: false, right: false, up: false, down: false };
  let shiftFocus = false;
  let mouseFocus = false;
  const touches = new Set<number>();
  let dragId: number | null = null;
  let dragAnchorX = 0;
  let dragAnchorY = 0;
  let dragShipX = 0;
  let dragShipY = 0;
  let lastTap = { at: -Infinity, x: 0, y: 0 };
  const input: Input = {
    moveX: 0,
    moveY: 0,
    focus: false,
    bomb: false,
    pointer: false,
    targetX: 0,
    targetY: 0,
  };

  function setupCanvas(): void {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(WORLD_W * dpr);
    canvas.height = Math.round(WORLD_H * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(): void {
    if (!ctx) return;
    render(ctx, state, colors, {
      high: options.getHigh(),
      newBestAt,
      reducedMotion,
      perks: options.getPerks(),
    });
  }

  function report(): void {
    if (reported) return;
    reported = true;
    options.onRunEnd(score(state));
  }

  function announceEvents(): void {
    for (const event of state.events) {
      switch (event) {
        case 'wave':
          options.announce(`Wave ${state.wave}.`);
          break;
        case 'boss':
          options.announce('Boss: The Dealer is at the table!');
          break;
        case 'phase': {
          const boss = findBoss(state);
          options.announce(`The Dealer switches to ${PHASE_NAMES[boss?.phase ?? 0]}.`);
          break;
        }
        case 'bossDown':
          options.announce('The Dealer is beaten! Extra heart.');
          break;
        case 'hit': {
          const lives = state.player.lives;
          if (lives > 0)
            options.announce(`Hit! ${lives} ${lives === 1 ? 'heart' : 'hearts'} left.`);
          break;
        }
        case 'wildReady':
          options.announce('Wild Card ready: press X.');
          break;
        case 'over': {
          const final = score(state);
          const best = final > bestAtStart && bestAtStart > 0 ? ' New best!' : '';
          options.announce(
            `Game over. Score ${formatScore(final)}. Wave ${state.wave}.${best} Press Space to play again.`,
          );
          break;
        }
        default:
          break;
      }
    }
  }

  function animating(): boolean {
    return state.status === 'running' || (state.status === 'over' && state.overTime < OVER_ANIM_S);
  }

  function pressed(dir: Dir): number {
    return held[dir] || tapped[dir] ? 1 : 0;
  }

  function clearTaps(): void {
    tapped.left = tapped.right = tapped.up = tapped.down = false;
  }

  function buildInput(): Input {
    input.moveX = pressed('right') - pressed('left');
    input.moveY = pressed('down') - pressed('up');
    input.focus = shiftFocus || mouseFocus || touches.size >= 2;
    input.pointer = dragId !== null && touches.size < 2;
    return input;
  }

  function onFrame(now: number): void {
    frame = 0;
    if (destroyed) return;
    const dt = lastTime === null ? 0 : now - lastTime;
    lastTime = now;
    const wasRunning = state.status === 'running';
    const clock = state.time;
    step(state, buildInput(), dt);
    input.bomb = false;
    // Keep a tap until a tick has used it (a fast display can draw frames with no tick).
    if (state.time !== clock || state.status !== 'running') clearTaps();
    if (bestAtStart > 0 && newBestAt === null && score(state) > bestAtStart) newBestAt = state.time;
    if (wasRunning && state.status === 'over') report();
    announceEvents();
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

  function releaseAll(): void {
    held.left = held.right = held.up = held.down = false;
    clearTaps();
    shiftFocus = false;
    mouseFocus = false;
    touches.clear();
    dragId = null;
  }

  function begin(): void {
    state.perks = options.getPerks();
    const next = startRun(state);
    if (next.status !== 'running') return;
    state = next;
    newBestAt = null;
    reported = false;
    bestAtStart = options.getHigh();
    reducedMotion = prefersReducedMotion();
    colors = deriveColors(readPalette(themeRoot));
    input.bomb = false;
    ensureLoop();
    draw();
    options.announce('Running. Arrows to move, Shift to focus, X for the Wild Card, P to pause.');
  }

  function togglePause(): void {
    if (state.status === 'running') pause(state);
    else if (state.status === 'paused') resume(state);
    else return;
    releaseAll();
    if (state.status === 'paused') stopLoop();
    else ensureLoop();
    draw();
    options.announce(
      state.status === 'paused' ? 'Paused. Press P or Space to resume.' : 'Running.',
    );
  }

  /** Space, Enter or a tap outside of play: start, resume or play again. */
  function press(): void {
    if (state.status === 'paused') togglePause();
    else if (canRestart(state)) begin();
  }

  function toWorld(clientX: number, clientY: number): [number, number] | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return [
      ((clientX - rect.left) * WORLD_W) / rect.width,
      ((clientY - rect.top) * WORLD_H) / rect.height,
    ];
  }

  setupCanvas();
  colors = deriveColors(readPalette(themeRoot));
  draw();

  return {
    keyDown(rawKey, repeat) {
      const key = rawKey.toLowerCase();
      const dir = DIRS[key];
      if (dir) {
        held[dir] = true;
        tapped[dir] = true;
        return true;
      }
      if (key === 'shift') {
        shiftFocus = true;
        return true;
      }
      if (key === ' ' || key === 'x') {
        if (repeat) return true;
        if (state.status === 'running') input.bomb = true;
        else if (key === ' ') press();
        return true;
      }
      if (key === 'enter') {
        if (state.status === 'running') return false;
        if (!repeat) press();
        return true;
      }
      if (PAUSE_KEYS.has(key)) {
        if (!repeat && (state.status === 'running' || state.status === 'paused')) togglePause();
        return true;
      }
      return false;
    },
    keyUp(rawKey) {
      const key = rawKey.toLowerCase();
      const dir = DIRS[key];
      if (dir) held[dir] = false;
      else if (key === 'shift') shiftFocus = false;
      else return false;
      return true;
    },
    pointerDown(pointer) {
      if (pointer.button === 2) {
        mouseFocus = true;
        return;
      }
      if (pointer.button !== 0) return;
      if (pointer.type !== 'mouse') touches.add(pointer.id);
      if (state.status !== 'running') {
        press();
        return;
      }
      const now = performance.now();
      const near =
        Math.abs(pointer.clientX - lastTap.x) < 40 && Math.abs(pointer.clientY - lastTap.y) < 40;
      if (now - lastTap.at < DOUBLE_TAP_MS && near) input.bomb = true;
      lastTap = { at: now, x: pointer.clientX, y: pointer.clientY };
      const at = toWorld(pointer.clientX, pointer.clientY);
      if (!at || touches.size >= 2) return;
      dragId = pointer.id;
      [dragAnchorX, dragAnchorY] = at;
      dragShipX = state.player.x;
      dragShipY = state.player.y;
      input.targetX = dragShipX;
      input.targetY = dragShipY;
    },
    pointerMove(pointer) {
      if (pointer.id !== dragId) return;
      const at = toWorld(pointer.clientX, pointer.clientY);
      if (!at) return;
      // Relative drag: the ship moves with the finger without hiding under it.
      input.targetX = dragShipX + at[0] - dragAnchorX;
      input.targetY = dragShipY + at[1] - dragAnchorY;
    },
    pointerUp(pointer) {
      if (pointer.button === 2) mouseFocus = false;
      touches.delete(pointer.id);
      if (pointer.id === dragId) dragId = null;
    },
    suspend() {
      releaseAll();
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
      colors = deriveColors(readPalette(themeRoot));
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
