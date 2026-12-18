import {
  CHIP_H,
  GROUND_Y,
  HERO_X,
  TOKEN_BONUS,
  WORLD_H,
  WORLD_W,
  canRestart,
  heroBox,
  score,
  type GameState,
  type Thing,
} from './engine';
import { drawHero } from './hero';

export interface Palette {
  table: string;
  card: string;
  ink: string;
  title: string;
  muted: string;
  chip1: string;
  onChip1: string;
  chip2: string;
  onChip2: string;
  accent: string;
  onAccent: string;
  back: string;
  backLine: string;
  ribbon: string;
  onRibbon: string;
  button: string;
  buttonActive: string;
  onButton: string;
  stat: string;
}

/** pocket-light, used when the theme variables are missing (tests, first paint). */
export const DEFAULT_PALETTE: Palette = {
  table: '#f4ecd2',
  card: '#fffaf0',
  ink: '#1d1b16',
  title: '#1d1b16',
  muted: '#5a5242',
  chip1: '#3d6620',
  onChip1: '#f4ecd2',
  chip2: '#c8462f',
  onChip2: '#fff7e0',
  accent: '#e3c45a',
  onAccent: '#1d1b16',
  back: '#3d6620',
  backLine: '#2f4f16',
  ribbon: '#c8462f',
  onRibbon: '#fffaf0',
  button: '#3d6620',
  buttonActive: '#c8462f',
  onButton: '#f4ecd2',
  stat: '#efe5c8',
};

const VARS: Record<keyof Palette, string> = {
  table: '--dd-table',
  card: '--dd-card',
  ink: '--dd-ink',
  title: '--dd-title',
  muted: '--dd-muted',
  chip1: '--dd-chip1',
  onChip1: '--dd-on-chip1',
  chip2: '--dd-chip2',
  onChip2: '--dd-on-chip2',
  accent: '--dd-accent',
  onAccent: '--dd-on-accent',
  back: '--dd-back',
  backLine: '--dd-back-line',
  ribbon: '--dd-ribbon',
  onRibbon: '--dd-on-ribbon',
  button: '--dd-button',
  buttonActive: '--dd-button-active',
  onButton: '--dd-on-button',
  stat: '--dd-stat',
};

export function readPalette(root: Element): Palette {
  const style = getComputedStyle(root);
  const pal = { ...DEFAULT_PALETTE };
  for (const key of Object.keys(VARS) as (keyof Palette)[]) {
    const value = style.getPropertyValue(VARS[key]).trim();
    if (value) pal[key] = value;
  }
  return pal;
}

export interface View {
  high: number;
  /** Run time when the score passed the previous best, or null. */
  newBestAt: number | null;
  reducedMotion: boolean;
}

const DISPLAY = '"Lilita One", system-ui, sans-serif';
const BODY = 'Rubik, system-ui, sans-serif';
const SHAKE_S = 0.35;

export const formatScore = (n: number): string => n.toLocaleString('en-US');

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  pal: Palette,
  view: View,
): void {
  ctx.save();
  const shaking = !view.reducedMotion && state.status === 'over' && state.overTime < SHAKE_S;
  if (shaking) {
    const fade = 1 - state.overTime / SHAKE_S;
    ctx.translate(
      Math.sin(state.overTime * 90) * 4 * fade,
      Math.cos(state.overTime * 70) * 2 * fade,
    );
  }
  drawBackdrop(ctx, state, pal, view.reducedMotion);
  drawGround(ctx, state.distance, pal);
  for (const thing of state.things) drawThing(ctx, thing, state.time, pal, view.reducedMotion);
  drawPlayer(ctx, state, pal);
  ctx.restore();

  drawPickup(ctx, state, pal, view.reducedMotion);
  if (state.status !== 'ready') drawHud(ctx, state, pal, view);
  if (state.status === 'ready') drawReady(ctx, pal);
  if (state.status === 'paused') drawPaused(ctx, pal);
  if (state.status === 'over') drawOver(ctx, state, pal, view);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  pal: Palette,
  still: boolean,
): void {
  ctx.fillStyle = pal.card;
  ctx.fillRect(-10, -10, WORLD_W + 20, WORLD_H + 20);

  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(290, 74, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const far = still ? 0 : state.distance * 0.12;
  ctx.globalAlpha = 0.55;
  for (let i = -1; i < 4; i++) {
    const period = 130;
    const x = i * period - (far % period);
    const index = Math.floor(far / period) + i;
    drawBackdropCard(ctx, x + 30, 92 + (index % 2) * 18, index % 2 === 0 ? -0.22 : 0.16, pal);
  }
  ctx.globalAlpha = 1;

  const mid = still ? 0 : state.distance * 0.35;
  ctx.fillStyle = pal.stat;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, GROUND_Y);
  for (let x = -10; x <= WORLD_W + 10; x += 6) {
    const u = (x + mid) / 60;
    ctx.lineTo(x, GROUND_Y - 34 - Math.sin(u) * 12 - Math.sin(u * 0.37 + 1) * 10);
  }
  ctx.lineTo(WORLD_W + 10, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBackdropCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  pal: Palette,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = pal.stat;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-17, -24, 34, 48, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.chip2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGround(ctx: CanvasRenderingContext2D, distance: number, pal: Palette): void {
  ctx.fillStyle = pal.back;
  ctx.fillRect(-10, GROUND_Y, WORLD_W + 20, WORLD_H - GROUND_Y + 10);
  ctx.strokeStyle = pal.backLine;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const offset = distance % 48;
  for (let x = -48; x < WORLD_W + 48; x += 48) {
    ctx.moveTo(x - offset + 8, GROUND_Y + 22);
    ctx.lineTo(x - offset + 22, GROUND_Y + 22);
    ctx.moveTo(x - offset + 30, GROUND_Y + 34);
    ctx.lineTo(x - offset + 38, GROUND_Y + 34);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = pal.ink;
  ctx.fillRect(-10, GROUND_Y, WORLD_W + 20, 8);
  ctx.strokeRect(-10, GROUND_Y, WORLD_W + 20, 8);
}

function drawThing(
  ctx: CanvasRenderingContext2D,
  thing: Thing,
  time: number,
  pal: Palette,
  still: boolean,
): void {
  if (thing.kind === 'chips') {
    const stacks = thing.w > 30 ? 2 : 1;
    const stackW = (thing.w - (stacks - 1) * 2) / stacks;
    for (let s = 0; s < stacks; s++)
      drawChipStack(ctx, thing.x + s * (stackW + 2), stackW, thing.size, pal);
    return;
  }
  const cx = thing.x + thing.w / 2;
  const cy = GROUND_Y - thing.y - thing.h / 2;
  if (thing.kind === 'dice')
    drawDie(ctx, cx, cy, thing.w, still ? 0.15 : thing.x * 0.035, (thing.id % 6) + 1, pal);
  else drawToken(ctx, cx, cy, thing.w / 2, still ? 1 : Math.cos(time * 5 + thing.id), pal);
}

function drawChipStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  size: number,
  pal: Palette,
): void {
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.ink;
  for (let i = 0; i < size; i++) {
    const y = GROUND_Y - (i + 1) * CHIP_H;
    // Alternate a hair left/right so the stack reads as loose chips.
    const nudge = i % 2 === 0 ? 0 : 1;
    ctx.fillStyle = i % 2 === 0 ? pal.chip2 : pal.chip1;
    ctx.beginPath();
    ctx.roundRect(x + nudge, y, w - 1, CHIP_H, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.card;
    for (const fx of [0.18, 0.47, 0.76]) ctx.fillRect(x + nudge + w * fx, y + 2, 3, CHIP_H - 4);
  }
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};

function drawDie(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angle: number,
  face: number,
  pal: Palette,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  for (const [px, py] of PIPS[face] ?? []) {
    ctx.beginPath();
    ctx.arc(px * size * 0.25, py * size * 0.25, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawToken(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  turn: number,
  pal: Palette,
): void {
  const squash = Math.max(0.18, Math.abs(turn));
  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * squash, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (squash < 0.5) return;
  ctx.strokeStyle = pal.onAccent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * squash * 0.55, r * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState, pal: Palette): void {
  const box = heroBox(state.hero);
  drawHero(
    ctx,
    box.x,
    GROUND_Y - box.y - box.h,
    box.w,
    box.h,
    {
      ducking: state.hero.ducking,
      airborne: state.hero.y > 0,
      stride: state.distance,
      dazed: state.status === 'over',
    },
    pal,
  );
}

function drawPickup(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  pal: Palette,
  still: boolean,
): void {
  const age = state.time - state.lastPickup;
  if (state.lastPickup < 0 || age > 0.7) return;
  const rise = still ? 0 : age * 30;
  outlinedText(ctx, `+${TOKEN_BONUS}`, HERO_X + 14, GROUND_Y - state.hero.y - 52 - rise, 16, pal);
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState, pal: Palette, view: View): void {
  const current = score(state);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.ink;
  ctx.font = `22px ${DISPLAY}`;
  const scoreText = formatScore(current);
  ctx.fillText(scoreText, WORLD_W - 12, 30);
  const scoreW = ctx.measureText(scoreText).width;
  ctx.fillStyle = pal.muted;
  ctx.font = `14px ${DISPLAY}`;
  ctx.fillText(`HI ${formatScore(Math.max(view.high, current))}`, WORLD_W - 22 - scoreW, 30);

  if (view.newBestAt === null || state.status !== 'running') return;
  const age = state.time - view.newBestAt;
  if (age > 1.8) return;
  if (!view.reducedMotion && Math.floor(age * 5) % 2 === 1) return;
  ribbon(ctx, 'NEW BEST!', 12, 12, pal);
}

function drawReady(ctx: CanvasRenderingContext2D, pal: Palette): void {
  outlinedText(ctx, 'Dilly Run', WORLD_W / 2, 78, 38, pal);
  pill(ctx, 'Press Space', WORLD_W / 2, 118, 150, pal.button, pal.onButton, pal);
  ctx.font = `500 12px ${BODY}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.fillText('or tap to start', WORLD_W / 2, 172);
}

function drawPaused(ctx: CanvasRenderingContext2D, pal: Palette): void {
  scrim(ctx, pal);
  panel(ctx, WORLD_W / 2 - 90, 70, 180, 84, pal.card, pal);
  centeredText(ctx, 'Paused', 106, `26px ${DISPLAY}`, pal.ink);
  centeredText(ctx, 'P or Space to resume', 134, `500 12px ${BODY}`, pal.muted);
}

function drawOver(ctx: CanvasRenderingContext2D, state: GameState, pal: Palette, view: View): void {
  if (!view.reducedMotion && state.overTime < SHAKE_S) return;
  scrim(ctx, pal);
  const final = score(state);
  const top = 40;
  panel(ctx, WORLD_W / 2 - 112, top, 224, 150, pal.card, pal);
  centeredText(ctx, 'Game over', top + 34, `26px ${DISPLAY}`, pal.ink);
  statTile(ctx, 'SCORE', formatScore(final), WORLD_W / 2 - 100, top + 48, pal);
  statTile(ctx, 'BEST', formatScore(Math.max(view.high, final)), WORLD_W / 2 + 4, top + 48, pal);
  if (view.newBestAt !== null) tag(ctx, 'NEW BEST', WORLD_W / 2 + 58, top + 44, pal);
  const ready = canRestart(state);
  pill(
    ctx,
    'Space to retry',
    WORLD_W / 2,
    top + 106,
    156,
    ready ? pal.buttonActive : pal.stat,
    ready ? pal.onButton : pal.muted,
    pal,
  );
}

function scrim(ctx: CanvasRenderingContext2D, pal: Palette): void {
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = pal.ink;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.globalAlpha = 1;
}

function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  pal: Palette,
): void {
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.roundRect(x, y + 4, w, h, 12);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function statTile(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
  pal: Palette,
): void {
  ctx.fillStyle = pal.stat;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, 96, 46, 9);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.font = `22px ${DISPLAY}`;
  ctx.fillText(value, x + 48, y + 25);
  ctx.fillStyle = pal.muted;
  ctx.font = `700 9px ${BODY}`;
  ctx.fillText(label, x + 48, y + 39);
}

function pill(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  y: number,
  w: number,
  fill: string,
  text: string,
  pal: Palette,
): void {
  panel(ctx, cx - w / 2, y, w, 32, fill, pal);
  centeredText(ctx, label, y + 22, `17px ${DISPLAY}`, text);
}

function tag(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  pal: Palette,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.08);
  ctx.font = `700 10px ${BODY}`;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = pal.chip1;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -9, w, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.onChip1;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 4);
  ctx.restore();
}

function ribbon(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  pal: Palette,
): void {
  ctx.font = `15px ${DISPLAY}`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = pal.ribbon;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.fillRect(x, y, w, 24);
  ctx.strokeRect(x, y, w, 24);
  ctx.fillStyle = pal.onRibbon;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + 18);
}

function centeredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  font: string,
  color: string,
): void {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, WORLD_W / 2, y);
}

/** Cream display text with an ink outline and drop, like the popup's `.out` headings. */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  pal: Palette,
): void {
  ctx.font = `${size}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(4, size / 6);
  ctx.strokeText(text, x, y + 3);
  ctx.fillStyle = pal.ink;
  ctx.fillText(text, x, y + 3);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = pal.card;
  ctx.fillText(text, x, y);
  ctx.lineJoin = 'miter';
}
