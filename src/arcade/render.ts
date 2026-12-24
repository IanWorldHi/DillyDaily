import { PHASE_NAMES, findBoss } from './boss';
import { BOMB_MAX_R, canRestart, score } from './engine';
import { drawHero } from './hero';
import { perkRows, type DailyPerks } from './perks';
import { BANNER_S, isBossWave } from './waves';
import {
  BULLET_HIT_SCALE,
  GRAZE_R,
  MAX_COMBO,
  MAX_POWER,
  STEP_S,
  WILD_MAX,
  WORLD_H,
  WORLD_W,
  at,
  maxLives,
  multiplier,
  type Bullet,
  type Enemy,
  type GameState,
} from './world';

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
  chip2: '#b53d27',
  onChip2: '#fff7e0',
  accent: '#e3c45a',
  onAccent: '#1d1b16',
  back: '#3d6620',
  backLine: '#2f4f16',
  ribbon: '#b53d27',
  onRibbon: '#fffaf0',
  button: '#3d6620',
  buttonActive: '#b53d27',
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

/** Colours derived from a palette once (not per frame). */
export interface Colors {
  pal: Palette;
  /** The table is dark: bullets get a glow and a light outline. */
  dark: boolean;
  /** Bullet tints 0-2, lifted towards white on dark tables so they read. */
  tints: [string, string, string];
  /** Particle tints 0-5 (bullet tints, card, title, XP). */
  fx: [string, string, string, string, string, string];
  /** XP gems: a hue no bullet uses, so pickups never read as projectiles. */
  xp: string;
  /** The gem's light facet. */
  xpLight: string;
  rim: string;
  /** Pip colours for card bullets (a tint, unless it matches the card). */
  pips: [string, string, string];
  /** Empty meter track on the table. */
  track: string;
}

function parseHex(color: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  const v = parseInt(m[1] ?? '0', 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function luminance(color: string): number {
  const rgb = parseHex(color);
  if (!rgb) return 1;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function mix(a: string, b: string, t: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  if (!x || !y) return a;
  const c = x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** Lifts a colour on a dark table until it stands out from it. */
function readable(color: string, table: string, card: string): string {
  let out = color;
  for (let t = 0.2; t <= 0.8 && contrast(out, table) < 3.2; t += 0.15) out = mix(color, card, t);
  return out;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Reads '#rrggbb' or the 'rgb(r, g, b)' that mix() returns. */
function parseColor(color: string): [number, number, number] | null {
  const hex = parseHex(color);
  if (hex) return hex;
  const m = /^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/i.exec(color.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Hue in degrees, or null for greys (too little chroma to have a hue worth avoiding). */
export function hueOf(color: string): number | null {
  const rgb = parseColor(color);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d < 50) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function hslHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number): string => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/**
 * The XP colour: the middle of the widest hue gap between the bullet tints (so it is as far from
 * every bullet as the palette allows), then lightened or darkened until it reads on the table.
 */
export function xpColor(tints: readonly string[], table: string): string {
  const hues = tints.map(hueOf).filter((h): h is number => h !== null);
  hues.sort((a, b) => a - b);
  let hue = 190;
  let widest = -1;
  hues.forEach((h, i) => {
    const gap = (hues[i + 1] ?? (hues[0] ?? 0) + 360) - h;
    if (gap > widest) {
      widest = gap;
      hue = (h + gap / 2) % 360;
    }
  });
  const dark = luminance(table) < 0.2;
  let l = dark ? 0.6 : 0.5;
  let out = hslHex(hue, 0.8, l);
  while (contrast(out, table) < 3 && l > 0.15 && l < 0.85) {
    l += dark ? 0.05 : -0.05;
    out = hslHex(hue, 0.8, l);
  }
  return out;
}

export function deriveColors(pal: Palette): Colors {
  const dark = luminance(pal.table) < 0.2;
  const lift = (c: string): string => (dark ? readable(c, pal.table, pal.card) : c);
  const tints: [string, string, string] = [lift(pal.chip2), lift(pal.chip1), lift(pal.accent)];
  // On ink-paper chip 2 and accent are the same red: "gold" becomes a grey between card and table.
  if (tints[2] === tints[0]) tints[2] = mix(pal.card, pal.table, 0.4);
  if (tints[1] === tints[0] || tints[1] === tints[2]) tints[1] = mix(pal.card, pal.table, 0.15);
  const xp = xpColor(tints, pal.table);
  return {
    pal,
    dark,
    tints,
    fx: [tints[0], tints[1], tints[2], pal.card, pal.title, xp],
    xp,
    xpLight: mix(xp, '#ffffff', 0.6),
    rim: pal.ink,
    pips: tints.map((t) => (t === pal.card ? pal.ink : t)) as [string, string, string],
    track: dark ? mix(pal.table, pal.card, 0.2) : pal.stat,
  };
}

export interface View {
  high: number;
  /** Run time when the score passed the previous best, or null. */
  newBestAt: number | null;
  reducedMotion: boolean;
  /** Today's daily perks, listed on the title screen. */
  perks: DailyPerks;
}

const DISPLAY = '"Lilita One", system-ui, sans-serif';
const BODY = 'Rubik, system-ui, sans-serif';
const TAU = Math.PI * 2;
/** Seconds of explosion before the game-over panel appears. */
const OVER_PANEL_S = 0.9;

export const formatScore = (n: number): string => Math.floor(n).toLocaleString('en-US');

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  view: View,
): void {
  const pal = colors.pal;
  const still = view.reducedMotion;
  ctx.save();
  if (!still && state.shake > 0.3) {
    const s = state.shake;
    ctx.translate(
      Math.sin(state.time * 97 + state.overTime * 89) * s * 0.5,
      Math.cos(state.time * 73) * s * 0.4,
    );
  }
  drawTable(ctx, state, colors, still);
  if (state.status === 'ready') {
    ctx.restore();
    drawTitle(ctx, colors, view);
    return;
  }
  drawPickups(ctx, state, colors, still);
  drawShots(ctx, state, colors);
  drawEnemies(ctx, state, colors, still);
  drawBomb(ctx, state, colors);
  drawPlayer(ctx, state, colors, still);
  drawBullets(ctx, state, colors);
  drawParticles(ctx, state, colors, still);
  drawPopups(ctx, state, pal, still);
  ctx.restore();

  if (!still && state.flash > 0) {
    ctx.globalAlpha = Math.min(0.45, state.flash * 0.4);
    ctx.fillStyle = pal.card;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.globalAlpha = 1;
  }
  drawBanner(ctx, state, colors, still);
  drawHud(ctx, state, colors, view);
  if (state.status === 'paused') drawPaused(ctx, pal);
  if (state.status === 'over' && state.overTime >= (still ? 0 : OVER_PANEL_S))
    drawOver(ctx, state, colors, view);
}

// ---------------------------------------------------------------------------------------------
// Table

function drawTable(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  const pal = colors.pal;
  ctx.fillStyle = pal.table;
  ctx.fillRect(-12, -12, WORLD_W + 24, WORLD_H + 24);

  // Drifting suit marks give a sense of flying up the table.
  ctx.globalAlpha = colors.dark ? 0.09 : 0.07;
  ctx.fillStyle = pal.title;
  ctx.beginPath();
  const t = still ? 0 : state.time;
  for (let i = 0; i < 22; i++) {
    const speed = 14 + (i % 4) * 7;
    const x = ((i * 97) % (WORLD_W + 20)) - 10;
    const y = ((((i * 61 + t * speed) % (WORLD_H + 40)) + WORLD_H + 40) % (WORLD_H + 40)) - 20;
    const r = 4 + (i % 3) * 2.5;
    suitPath(ctx, i % 4, x, y, r);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Appends a suit glyph (0 spade, 1 heart, 2 diamond, 3 club) centred on (x, y). */
function suitPath(
  ctx: CanvasRenderingContext2D,
  suit: number,
  x: number,
  y: number,
  r: number,
): void {
  if (suit === 1) heartPath(ctx, x, y, r);
  else if (suit === 2) {
    ctx.moveTo(x, y - r * 1.2);
    ctx.lineTo(x + r * 0.85, y);
    ctx.lineTo(x, y + r * 1.2);
    ctx.lineTo(x - r * 0.85, y);
    ctx.closePath();
  } else if (suit === 3) clubPath(ctx, x, y, r, 0);
  else spadePath(ctx, x, y, r);
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.15, x - r * 0.75, y - r * 1.35, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.75, y - r * 1.35, x + r * 1.6, y - r * 0.15, x, y + r);
  ctx.closePath();
}

function spadePath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x, y - r * 1.1);
  ctx.bezierCurveTo(x + r * 1.6, y + r * 0.05, x + r * 0.8, y + r * 1.2, x, y + r * 0.45);
  ctx.bezierCurveTo(x - r * 0.8, y + r * 1.2, x - r * 1.6, y + r * 0.05, x, y - r * 1.1);
  ctx.closePath();
  ctx.moveTo(x, y + r * 0.2);
  ctx.lineTo(x + r * 0.4, y + r * 1.1);
  ctx.lineTo(x - r * 0.4, y + r * 1.1);
  ctx.closePath();
}

function clubPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  grow: number,
): void {
  const c = r * 0.5 + grow;
  // Three lobes: top, bottom-left, bottom-right.
  ctx.moveTo(x + c, y - r * 0.45);
  ctx.arc(x, y - r * 0.45, c, 0, TAU);
  ctx.moveTo(x - r * 0.48 + c, y + r * 0.18);
  ctx.arc(x - r * 0.48, y + r * 0.18, c, 0, TAU);
  ctx.moveTo(x + r * 0.48 + c, y + r * 0.18);
  ctx.arc(x + r * 0.48, y + r * 0.18, c, 0, TAU);
  ctx.moveTo(x, y);
  ctx.lineTo(x + r * 0.32 + grow, y + r + grow);
  ctx.lineTo(x - r * 0.32 - grow, y + r + grow);
  ctx.closePath();
}

// ---------------------------------------------------------------------------------------------
// Bullets: drawn in batched passes (glow, outline, body, core) so each pass is one fill call.

/**
 * Appends a spike whose base is centred on (bx, by), pointing along (dx, dy). The winding matches
 * heartPath's (clockwise on screen), so where the base overlaps the heart it fills, not cancels.
 */
function spike(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  dx: number,
  dy: number,
  len: number,
  hw: number,
): void {
  const d = Math.hypot(dx, dy);
  const ux = dx / d;
  const uy = dy / d;
  ctx.moveTo(bx + uy * hw, by - ux * hw);
  ctx.lineTo(bx + ux * len, by + uy * len);
  ctx.lineTo(bx - uy * hw, by + ux * hw);
  ctx.closePath();
}

/** A heart bullet: devil horns and side thorns, so it never reads as a life to collect. */
function thornyHeartPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  grow: number,
): void {
  heartPath(ctx, x, y, r + grow);
  for (let side = -1; side <= 1; side += 2) {
    spike(ctx, x + side * 0.5 * r, y - 0.8 * r, side * 0.4, -1, 0.65 * r + grow, 0.2 * r + grow);
    spike(ctx, x + side * 0.9 * r, y + 0.05 * r, side, 0.35, 0.45 * r + grow, 0.18 * r + grow);
  }
}

/** The jagged crack down a heart bullet: a broken heart hurts. */
function crackPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x, y - 0.45 * r);
  ctx.lineTo(x - 0.28 * r, y - 0.05 * r);
  ctx.lineTo(x + 0.22 * r, y + 0.3 * r);
  ctx.lineTo(x - 0.1 * r, y + 0.72 * r);
}

function bulletPath(ctx: CanvasRenderingContext2D, b: Bullet, grow: number): void {
  const r = b.r + grow;
  switch (b.shape) {
    case 'heart':
      thornyHeartPath(ctx, b.x, b.y, b.r * 1.05, grow * 1.05);
      return;
    case 'club':
      clubPath(ctx, b.x, b.y, b.r * 1.05, grow);
      return;
    case 'diamond':
    case 'card': {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / sp;
      const uy = b.vy / sp;
      if (b.shape === 'diamond') {
        const l = b.r * 1.55 + grow;
        const w = b.r * 0.85 + grow;
        ctx.moveTo(b.x + ux * l, b.y + uy * l);
        ctx.lineTo(b.x - uy * w, b.y + ux * w);
        ctx.lineTo(b.x - ux * l, b.y - uy * l);
        ctx.lineTo(b.x + uy * w, b.y - ux * w);
        ctx.closePath();
        return;
      }
      const hl = b.r * 1.25 + grow;
      const hw = b.r * 0.85 + grow;
      ctx.moveTo(b.x + ux * hl - uy * hw, b.y + uy * hl + ux * hw);
      ctx.lineTo(b.x + ux * hl + uy * hw, b.y + uy * hl - ux * hw);
      ctx.lineTo(b.x - ux * hl + uy * hw, b.y - uy * hl - ux * hw);
      ctx.lineTo(b.x - ux * hl - uy * hw, b.y - uy * hl + ux * hw);
      ctx.closePath();
      return;
    }
    default:
      ctx.moveTo(b.x + r, b.y);
      ctx.arc(b.x, b.y, r, 0, TAU);
  }
}

function drawBullets(ctx: CanvasRenderingContext2D, state: GameState, colors: Colors): void {
  const pool = state.bullets;
  const n = pool.n;
  if (n === 0) return;
  const pal = colors.pal;

  if (colors.dark) {
    ctx.globalAlpha = 0.24;
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = colors.tints[t as 0 | 1 | 2];
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const b = at(pool, i);
        if (b.tint !== t) continue;
        const g = b.r * 1.9 + 2;
        ctx.moveTo(b.x + g, b.y);
        ctx.arc(b.x, b.y, g, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = colors.rim;
  ctx.beginPath();
  for (let i = 0; i < n; i++) bulletPath(ctx, at(pool, i), 1.7);
  ctx.fill();

  for (let t = 0; t < 3; t++) {
    ctx.fillStyle = colors.tints[t as 0 | 1 | 2];
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const b = at(pool, i);
      if (b.tint === t && b.shape !== 'card') bulletPath(ctx, b, 0);
    }
    ctx.fill();
  }

  // Card bodies, then every bright core in one pass. A core is exactly the bullet's hit circle,
  // so the rule on screen is the real one: you are hit when your ship's core touches a core.
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const b = at(pool, i);
    if (b.shape === 'card') {
      bulletPath(ctx, b, 0);
      continue;
    }
    const cr = b.r * BULLET_HIT_SCALE;
    ctx.moveTo(b.x + cr, b.y);
    ctx.arc(b.x, b.y, cr, 0, TAU);
  }
  ctx.fill();

  // Pips on the cards.
  for (let t = 0; t < 3; t++) {
    ctx.fillStyle = colors.pips[t as 0 | 1 | 2];
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const b = at(pool, i);
      if (b.tint !== t || b.shape !== 'card') continue;
      const p = b.r * BULLET_HIT_SCALE;
      ctx.moveTo(b.x, b.y - p);
      ctx.lineTo(b.x + p * 0.7, b.y);
      ctx.lineTo(b.x, b.y + p);
      ctx.lineTo(b.x - p * 0.7, b.y);
      ctx.closePath();
    }
    ctx.fill();
  }

  // Cracks over the heart bullets, in one stroke.
  ctx.strokeStyle = colors.rim;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const b = at(pool, i);
    if (b.shape === 'heart') crackPath(ctx, b.x, b.y, b.r * 1.05);
  }
  ctx.stroke();
}

function drawShots(ctx: CanvasRenderingContext2D, state: GameState, colors: Colors): void {
  const pool = state.shots;
  if (pool.n === 0) return;
  // The player's own fire stays faint and colourless so it never reads as enemy bullets. Focus
  // fire is drawn as a soft beam with bright needles.
  ctx.lineCap = 'round';
  ctx.strokeStyle = colors.pal.title;
  for (let pass = 0; pass < 3; pass++) {
    const focus = pass > 0;
    ctx.globalAlpha = pass === 0 ? 0.32 : pass === 1 ? 0.14 : 0.55;
    ctx.lineWidth = pass === 0 ? 3 : pass === 1 ? 9 : 1.6;
    const tail = focus ? 0.085 : 0.022;
    ctx.beginPath();
    for (let i = 0; i < pool.n; i++) {
      const s = at(pool, i);
      if (s.focus !== focus) continue;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * tail, s.y - s.vy * tail);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

// ---------------------------------------------------------------------------------------------
// Enemies

function drawEnemies(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  const pool = state.enemies;
  for (let i = 0; i < pool.n; i++) {
    const e = at(pool, i);
    if (e.kind === 'boss') drawDealer(ctx, state, e, colors, still);
    else drawSuitEnemy(ctx, state, e, colors, still);
  }
}

function telegraphLine(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  length: number,
  colors: Colors,
  t: number,
): void {
  ctx.save();
  ctx.strokeStyle = colors.tints[0];
  ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 30);
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  ctx.lineTo(e.x + Math.cos(e.aim) * length, e.y + Math.sin(e.aim) * length);
  ctx.stroke();
  ctx.restore();
}

function drawSuitEnemy(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  e: Enemy,
  colors: Colors,
  still: boolean,
): void {
  const pal = colors.pal;
  const t = still ? 0 : state.time;
  if (e.warn > 0 && e.shoots)
    telegraphLine(ctx, e, e.kind === 'diamond' ? 90 : 60, colors, state.time);

  ctx.save();
  ctx.translate(e.x, e.y);
  let w = e.r * 1.5;
  let h = e.r * 2;
  let angle = 0;
  let suit = 0;
  let pip = pal.ink;
  if (e.kind === 'spade') {
    angle = e.mode === 2 ? Math.atan2(e.vy, e.vx) - Math.PI / 2 : Math.sin(t * 6 + e.tx) * 0.12;
  } else if (e.kind === 'heart') {
    suit = 1;
    pip = colors.tints[0];
    const swell = e.mode === 1 && e.fire < 0.3 ? 1 + (0.3 - e.fire) * 0.6 : 1;
    w *= swell;
    h *= swell;
  } else if (e.kind === 'diamond') {
    suit = 2;
    pip = colors.tints[0];
    angle = Math.PI / 4;
    w = h = e.r * 1.6;
  } else {
    suit = 3;
    angle = e.spin;
  }
  ctx.rotate(angle);

  // Hard offset shadow, card, inner frame.
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 2, -h / 2 + 3, w, h, 4);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Telegraphs flash loudly (accent); hits only flicker the card a shade.
  const warning = e.warn > 0 && Math.floor(state.time * 16) % 2 === 0;
  ctx.fillStyle = warning ? pal.accent : e.hitFlash > 0 ? pal.stat : pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.stroke();
  if (e.kind === 'diamond') ctx.rotate(-angle);

  ctx.fillStyle = pip;
  ctx.beginPath();
  suitPath(ctx, suit, 0, suit === 3 ? -1 : 0, e.r * 0.5);
  ctx.fill();
  if (e.kind === 'spade') {
    // Spade darts carry a pointed nose so their dive direction reads.
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 2, h / 2 - 1);
    ctx.lineTo(0, h / 2 + 7);
    ctx.lineTo(w / 2 - 2, h / 2 - 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawDealer(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  e: Enemy,
  colors: Colors,
  still: boolean,
): void {
  const pal = colors.pal;
  const t = still ? 0 : e.age;
  if (e.warn > 0) telegraphLine(ctx, e, 120, colors, state.time);
  const x = e.x;
  const y = e.y;

  // Shield bubble while changing phase.
  if (e.shield > 0 && e.mode > 0) {
    ctx.strokeStyle = colors.tints[2];
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(state.time * 20);
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The fan of cards behind: spreads and riffles with the phase.
  const spread = e.phase === 0 ? 0.75 : e.phase === 1 ? 0.45 + Math.sin(t * 5) * 0.25 : 0.32;
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(x, y + 18);
    ctx.rotate(i * spread * 0.5 + Math.PI);
    ctx.translate(0, 30);
    ctx.fillStyle = pal.card;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-11, -15, 22, 32, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? colors.tints[0] : pal.ink;
    ctx.beginPath();
    suitPath(ctx, (i + 2) % 4, 0, 0, 5);
    ctx.fill();
    ctx.restore();
  }

  // Body: a big card with a frame.
  const hit = e.hitFlash > 0;
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.roundRect(x - 22, y - 23, 48, 60, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = hit ? pal.stat : pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - 24, y - 26, 48, 58, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = colors.tints[0];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 19, y - 21, 38, 48, 4);
  ctx.stroke();

  // Face: eyes with brows, a curled moustache, bow tie.
  const angry = e.warn > 0 || e.phase === 2;
  ctx.fillStyle = pal.ink;
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.ellipse(x + s * 8, y - 5, 3.2, angry ? 2.4 : 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = pal.card;
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.arc(x + s * 8 + 1, y - 6, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let s = -1; s <= 1; s += 2) {
    ctx.moveTo(x + s * 3, y - 11 + (angry ? 1 : 0));
    ctx.lineTo(x + s * 12, y - (angry ? 13 : 12));
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + 5);
  ctx.quadraticCurveTo(x - 8, y + 11, x - 14, y + 5);
  ctx.quadraticCurveTo(x - 15, y + 1, x - 11, y + 3);
  ctx.moveTo(x, y + 5);
  ctx.quadraticCurveTo(x + 8, y + 11, x + 14, y + 5);
  ctx.quadraticCurveTo(x + 15, y + 1, x + 11, y + 3);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = colors.tints[0];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 20);
  ctx.lineTo(x - 9, y + 15);
  ctx.lineTo(x - 9, y + 25);
  ctx.closePath();
  ctx.moveTo(x, y + 20);
  ctx.lineTo(x + 9, y + 25);
  ctx.lineTo(x + 9, y + 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top hat (outlined in the card colour so it reads on dark tables).
  ctx.fillStyle = pal.ink;
  ctx.strokeStyle = colors.dark ? pal.card : pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 15, y - 52, 30, 26, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y - 26, 27, 5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colors.tints[0];
  ctx.fillRect(x - 14, y - 34, 28, 5);

  // White gloves, dealing.
  const reach = e.phase === 1 ? Math.sin(t * 5) * 8 : e.phase === 2 ? Math.sin(t * 3) * 4 : 0;
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.arc(x + s * (36 + reach), y + 16 - s * reach * 0.5, 7, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------------------------
// Player, pickups, bomb, particles, popups

/**
 * Where to draw the ship: between its last two ticks, by how far the clock has run into the next
 * one, so it glides on any refresh rate instead of stepping at the 120 Hz tick.
 */
export function shipPosition(state: GameState): [number, number] {
  const p = state.player;
  const t = Math.min(1, state.acc / STEP_S);
  return [p.prevX + (p.x - p.prevX) * t, p.prevY + (p.y - p.prevY) * t];
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  if (state.status === 'over') return;
  const p = state.player;
  const pal = colors.pal;
  const blinking = p.invuln > 0 && !state.bomb.active && p.invuln < 2.3;
  if (blinking && !still && Math.floor(state.time * 14) % 2 === 0) return;
  if (blinking && still) ctx.globalAlpha = 0.45;
  const [x, y] = shipPosition(state);

  if (p.focus) {
    ctx.strokeStyle = pal.title;
    ctx.globalAlpha *= 0.35;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = still ? 0 : -state.time * 20;
    ctx.beginPath();
    ctx.arc(x, y, GRAZE_R, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = blinking && still ? 0.45 : 1;
  }
  drawHero(
    ctx,
    x,
    y,
    {
      bank: Math.max(-0.35, Math.min(0.35, p.vx / 500)),
      time: still ? 0 : state.time,
      power: p.power,
      focus: p.focus,
    },
    pal,
  );
  ctx.globalAlpha = 1;
}

/**
 * Appends an XP gem centred on (x, y): a cut jewel with a flat crown and a pointed base, a shape
 * no bullet has. `grow` widens it for the outline pass; `facet` draws only the light top face.
 */
function gemPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  grow: number,
  facet: boolean,
): void {
  const top = y - 4.5 * s - grow;
  const crown = y - 1.5 * s;
  if (facet) {
    ctx.moveTo(x - 3 * s, y - 4.5 * s);
    ctx.lineTo(x + 3 * s, y - 4.5 * s);
    ctx.lineTo(x + 1.6 * s, crown);
    ctx.lineTo(x - 1.6 * s, crown);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x - 3 * s - grow * 0.6, top);
  ctx.lineTo(x + 3 * s + grow * 0.6, top);
  ctx.lineTo(x + 5.5 * s + grow, crown);
  ctx.lineTo(x, y + 5.5 * s + grow * 1.4);
  ctx.lineTo(x - 5.5 * s - grow, crown);
  ctx.closePath();
}

/** Gem scale: a gentle twinkle, held still when motion is reduced. */
function gemScale(age: number, x: number, still: boolean): number {
  return still ? 1 : 1 + 0.09 * Math.sin(age * 6 + x * 0.13);
}

function drawPickups(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  const pool = state.pickups;
  if (pool.n === 0) return;
  const pal = colors.pal;
  if (colors.dark) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = colors.xp;
    ctx.beginPath();
    for (let i = 0; i < pool.n; i++) {
      const k = at(pool, i);
      if (k.kind !== 'xp') continue;
      ctx.moveTo(k.x + 9, k.y);
      ctx.arc(k.x, k.y, 9, 0, TAU);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (let pass = 0; pass < 3; pass++) {
    ctx.fillStyle = pass === 0 ? pal.ink : pass === 1 ? colors.xp : colors.xpLight;
    ctx.beginPath();
    for (let i = 0; i < pool.n; i++) {
      const k = at(pool, i);
      if (k.kind !== 'xp') continue;
      gemPath(ctx, k.x, k.y, gemScale(k.age, k.x, still), pass === 0 ? 1.5 : 0, pass === 2);
    }
    ctx.fill();
  }

  for (let i = 0; i < pool.n; i++) {
    const k = at(pool, i);
    if (k.kind !== 'power') continue;
    const bob = Math.sin(k.age * 6) * 0.15;
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(bob);
    ctx.fillStyle = pal.chip1;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-8, -10, 16, 20, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.onChip1;
    ctx.font = `13px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, 1);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }
}

function drawBomb(ctx: CanvasRenderingContext2D, state: GameState, colors: Colors): void {
  const bomb = state.bomb;
  if (!bomb.active) return;
  const fade = 1 - bomb.radius / BOMB_MAX_R;
  ctx.globalAlpha = Math.max(0, fade);
  ctx.lineWidth = 10;
  ctx.strokeStyle = colors.tints[2];
  ctx.beginPath();
  ctx.arc(bomb.x, bomb.y, bomb.radius, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = colors.pal.card;
  ctx.beginPath();
  ctx.arc(bomb.x, bomb.y, Math.max(0, bomb.radius - 14), 0, TAU);
  ctx.stroke();
  // A ring of card suits riding the shockwave.
  ctx.fillStyle = colors.tints[0];
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + bomb.age * 2;
    suitPath(ctx, i % 4, bomb.x + Math.cos(a) * bomb.radius, bomb.y + Math.sin(a) * bomb.radius, 6);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  const pool = state.particles;
  if (pool.n === 0) return;
  for (let tint = 0; tint < colors.fx.length; tint++) {
    ctx.fillStyle = colors.fx[tint as 0 | 1 | 2 | 3 | 4 | 5];
    ctx.beginPath();
    for (let i = 0; i < pool.n; i++) {
      const q = at(pool, i);
      if (q.tint !== tint || q.kind === 'ring') continue;
      const life = q.life / q.max;
      if (q.kind === 'confetti') {
        const c = Math.cos(q.rot) * q.size;
        const s = Math.sin(q.rot) * q.size * 0.6;
        ctx.moveTo(q.x + c, q.y + s);
        ctx.lineTo(q.x - s, q.y + c * 0.5);
        ctx.lineTo(q.x - c, q.y - s);
        ctx.lineTo(q.x + s, q.y - c * 0.5);
        ctx.closePath();
      } else {
        const r = q.size * (0.4 + life * 0.8);
        ctx.rect(q.x - r, q.y - r, r * 2, r * 2);
      }
    }
    ctx.fill();
  }
  ctx.lineWidth = 3;
  for (let i = 0; i < pool.n; i++) {
    const q = at(pool, i);
    if (q.kind !== 'ring') continue;
    const life = q.life / q.max;
    ctx.globalAlpha = life;
    ctx.strokeStyle = colors.fx[q.tint as 0 | 1 | 2 | 3 | 4 | 5] ?? colors.pal.card;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * (still ? 0.8 : 1 - life * 0.7), 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  pal: Palette,
  still: boolean,
): void {
  const pool = state.popups;
  for (let i = 0; i < pool.n; i++) {
    const q = at(pool, i);
    const life = q.age / (q.big ? 1.6 : 0.8);
    ctx.globalAlpha = life > 0.7 ? (1 - life) / 0.3 : 1;
    const pop = still ? 1 : Math.min(1, 0.6 + q.age * 6);
    outlinedText(ctx, q.text, q.x, q.y, (q.big ? 22 : 13) * pop, pal);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------------------
// HUD and overlays

function drawBanner(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  still: boolean,
): void {
  if (state.status !== 'running' && state.status !== 'paused') return;
  const pal = colors.pal;
  if (state.waveStage === 'clear') {
    if (isBossWave(state.wave)) {
      outlinedText(ctx, 'House beaten!', WORLD_W / 2, 170, 30, pal);
      centeredText(ctx, 'Extra heart · next loop is harder', 196, `700 12px ${BODY}`, pal.title);
    } else outlinedText(ctx, 'Wave clear!', WORLD_W / 2, 170, 26, pal);
    return;
  }
  const t = state.waveClock;
  if (t > BANNER_S + 0.3) return;
  const slide = still ? 0 : Math.max(0, 1 - t / 0.25) * -WORLD_W;
  const fade = t > BANNER_S ? 1 - (t - BANNER_S) / 0.3 : 1;
  ctx.globalAlpha = Math.max(0, fade);
  if (isBossWave(state.wave)) {
    ribbonBand(ctx, 150, colors);
    outlinedText(ctx, 'THE DEALER', WORLD_W / 2 + slide, 170, 32, pal);
    centeredText(ctx, 'Fan · Shuffle · Deal', 196, `700 12px ${BODY}`, pal.onRibbon);
  } else {
    outlinedText(ctx, `WAVE ${state.wave}`, WORLD_W / 2 + slide, 166, 32, pal);
    const tip = TIPS[state.wave - 1];
    if (tip) centeredText(ctx, tip, 192, `700 12px ${BODY}`, pal.title);
  }
  ctx.globalAlpha = 1;
}

const TIPS = [
  'You fire automatically: just move',
  'Hold Shift to focus: slow, strong, see your hitbox',
  'Graze bullets to fill WILD, then press X',
];

function ribbonBand(ctx: CanvasRenderingContext2D, y: number, colors: Colors): void {
  const pal = colors.pal;
  ctx.fillStyle = pal.ribbon;
  ctx.strokeStyle = colors.dark ? pal.card : pal.ink;
  ctx.lineWidth = 3;
  ctx.fillRect(-4, y - 26, WORLD_W + 8, 80);
  ctx.strokeRect(-4, y - 26, WORLD_W + 8, 80);
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  view: View,
): void {
  const pal = colors.pal;
  const p = state.player;
  const current = score(state);

  // Score (an XP gem beside it: gems feed it) and best, top left.
  for (let pass = 0; pass < 3; pass++) {
    ctx.fillStyle = pass === 0 ? pal.ink : pass === 1 ? colors.xp : colors.xpLight;
    ctx.beginPath();
    gemPath(ctx, 16, 14, 1, pass === 0 ? 1.5 : 0, pass === 2);
    ctx.fill();
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  hudText(ctx, formatScore(current), 26, 22, `20px ${DISPLAY}`, colors);
  hudText(
    ctx,
    `HI ${formatScore(Math.max(view.high, current))}`,
    10,
    37,
    `700 10px ${BODY}`,
    colors,
  );

  // Wave (or the boss's HP bar), top centre.
  const boss = findBoss(state);
  ctx.textAlign = 'center';
  if (boss && boss.mode > 0) {
    const x = 106;
    const w = WORLD_W - 2 * x;
    const y = 21;
    hudText(
      ctx,
      `THE DEALER · ${PHASE_NAMES[boss.phase] ?? ''}`,
      WORLD_W / 2,
      15,
      `700 9px ${BODY}`,
      colors,
    );
    ctx.fillStyle = pal.ink;
    ctx.fillRect(x - 2, y - 2, w + 4, 11);
    ctx.fillStyle = colors.tints[0];
    ctx.fillRect(x, y, w * Math.max(0, boss.hp / boss.maxHp), 7);
    ctx.fillStyle = pal.ink;
    ctx.fillRect(x + w / 3 - 1, y, 2, 7);
    ctx.fillRect(x + (2 * w) / 3 - 1, y, 2, 7);
  } else {
    hudText(ctx, `WAVE ${Math.max(1, state.wave)}`, WORLD_W / 2, 16, `700 10px ${BODY}`, colors);
  }

  // Hearts, top right.
  for (let i = 0; i < maxLives(state); i++) {
    const x = WORLD_W - 16 - i * 20;
    ctx.beginPath();
    heartPath(ctx, x, 13, 7);
    ctx.fillStyle = i < p.lives ? colors.tints[0] : pal.table;
    ctx.strokeStyle = colors.dark ? pal.card : pal.ink;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  }

  // Combo, under the hearts.
  const mult = multiplier(state);
  if (mult > 1) {
    ctx.textAlign = 'right';
    outlinedTextAligned(
      ctx,
      `x${mult}`,
      WORLD_W - 10,
      44,
      18,
      pal,
      mult >= MAX_COMBO ? colors.tints[2] : pal.card,
    );
    const frac = state.comboTimer > 0 ? Math.min(1, state.comboTimer / 2.6) : state.combo - mult;
    ctx.fillStyle = colors.tints[2];
    ctx.fillRect(WORLD_W - 52, 50, 42 * frac, 3);
  }

  // New best ribbon.
  if (view.newBestAt !== null && state.status === 'running') {
    const age = state.time - view.newBestAt;
    if (age < 1.8 && (view.reducedMotion || Math.floor(age * 5) % 2 === 0)) {
      ctx.font = `13px ${DISPLAY}`;
      ctx.textAlign = 'left';
      const w = ctx.measureText('NEW BEST!').width + 12;
      ctx.fillStyle = pal.ribbon;
      ctx.strokeStyle = colors.dark ? pal.card : pal.ink;
      ctx.lineWidth = 2;
      ctx.fillRect(10, 44, w, 18);
      ctx.strokeRect(10, 44, w, 18);
      ctx.fillStyle = pal.onRibbon;
      ctx.fillText('NEW BEST!', 16, 58);
    }
  }

  // WILD meter, bottom left.
  const by = WORLD_H - 14;
  const ready = state.wild >= WILD_MAX;
  ctx.textAlign = 'left';
  hudText(ctx, 'WILD', 10, by + 8, `11px ${DISPLAY}`, colors);
  const mx = 42;
  const mw = 96;
  ctx.fillStyle = pal.ink;
  ctx.fillRect(mx - 2, by - 1, mw + 4, 10);
  ctx.fillStyle = colors.track;
  ctx.fillRect(mx, by + 1, mw, 6);
  const pulse = ready && !view.reducedMotion && Math.floor(state.time * 6) % 2 === 0;
  ctx.fillStyle = pulse ? pal.card : colors.tints[2];
  ctx.fillRect(mx, by + 1, (mw * state.wild) / WILD_MAX, 6);
  if (ready) hudText(ctx, 'X / Space!', mx + mw + 8, by + 8, `11px ${DISPLAY}`, colors);

  // Shot level, bottom right.
  ctx.textAlign = 'right';
  const px = WORLD_W - 10;
  for (let i = 0; i < MAX_POWER; i++) {
    const x = px - (MAX_POWER - 1 - i) * 11 - 8;
    ctx.fillStyle = i < p.power ? colors.tints[1] : colors.track;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, by - 3, 8, 12, 2);
    ctx.fill();
    ctx.stroke();
  }
  hudText(ctx, 'PWR', px - 4 * 11 - 2, by + 8, `11px ${DISPLAY}`, colors);
  ctx.lineJoin = 'miter';
}

/** Text straight on the table: title colour with a thin outline of the table for legibility. */
function hudText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  colors: Colors,
): void {
  ctx.font = font;
  ctx.strokeStyle = colors.pal.table;
  ctx.lineWidth = 3;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colors.pal.title;
  ctx.fillText(text, x, y);
}

function drawTitle(ctx: CanvasRenderingContext2D, colors: Colors, view: View): void {
  const pal = colors.pal;
  // A still bloom of suits behind the logo, like a pattern frozen mid-shuffle.
  const cx = WORLD_W / 2;
  const cy = 86;
  for (let ringN = 0; ringN < 3; ringN++) {
    const count = 14 + ringN * 4;
    const radius = 46 + ringN * 26;
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + ringN * 0.4;
      suitPath(
        ctx,
        (i + ringN) % 4,
        cx + Math.cos(a) * radius,
        cy + Math.sin(a) * radius * 0.72,
        5.5,
      );
    }
    ctx.fill();
    ctx.fillStyle = colors.tints[ringN as 0 | 1 | 2];
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + ringN * 0.4;
      suitPath(
        ctx,
        (i + ringN) % 4,
        cx + Math.cos(a) * radius,
        cy + Math.sin(a) * radius * 0.72,
        4,
      );
    }
    ctx.fill();
  }
  outlinedText(ctx, 'Shuffle', cx, cy - 4, 40, pal);
  outlinedText(ctx, 'Storm', cx, cy + 34, 40, pal);

  // Today's perks (the controls are listed under the game). Cleared dailies light up a row each.
  const left = 34;
  const right = WORLD_W - 34;
  panel(ctx, left, 188, right - left, 108, pal.card, pal);
  const { perks } = view;
  ctx.font = `700 9px ${BODY}`;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'left';
  ctx.fillText("TODAY'S PERKS", left + 14, 207);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.muted;
  ctx.fillText(`${perks.cleared}/${perks.total} DAILIES CLEARED`, right - 14, 207);
  perkRows(perks).forEach((row, i) => {
    const y = 228 + i * 19;
    ctx.beginPath();
    suitPath(ctx, i, left + 18, y - 4, 5);
    ctx.fillStyle = row.unlocked ? colors.tints[(i % 3) as 0 | 1 | 2] : pal.stat;
    ctx.strokeStyle = row.unlocked ? pal.ink : pal.muted;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `13px ${DISPLAY}`;
    ctx.fillStyle = row.unlocked ? pal.ink : pal.muted;
    ctx.fillText(row.name, left + 30, y);
    ctx.font = `500 10px ${BODY}`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(row.detail, left + 112, y);
    ctx.textAlign = 'right';
    ctx.font = `700 9px ${BODY}`;
    ctx.fillStyle = row.unlocked ? pal.ink : pal.muted;
    ctx.fillText(row.unlocked ? 'ON' : row.need, right - 14, y);
  });
  if (view.high > 0) {
    ctx.textAlign = 'center';
    hudText(ctx, `BEST ${formatScore(view.high)}`, cx, 176, `14px ${DISPLAY}`, colors);
  }
  pill(ctx, 'Space / tap to deal in', cx, 308, 220, pal.buttonActive, pal.onButton, pal);
  drawHero(ctx, cx, 360, { bank: 0, time: 0, power: 1, focus: false }, pal);
}

function drawPaused(ctx: CanvasRenderingContext2D, pal: Palette): void {
  scrim(ctx, pal);
  panel(ctx, WORLD_W / 2 - 95, 140, 190, 88, pal.card, pal);
  centeredText(ctx, 'Paused', 178, `28px ${DISPLAY}`, pal.ink);
  centeredText(ctx, 'P or Space to resume', 206, `500 12px ${BODY}`, pal.muted);
}

function drawOver(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  colors: Colors,
  view: View,
): void {
  const pal = colors.pal;
  scrim(ctx, pal);
  const final = score(state);
  const top = 62;
  const left = WORLD_W / 2 - 124;
  panel(ctx, left, top, 248, 236, pal.card, pal);
  centeredText(ctx, 'Game over', top + 38, `30px ${DISPLAY}`, pal.ink);
  statTile(ctx, 'SCORE', formatScore(final), left + 14, top + 54, 106, pal);
  statTile(ctx, 'BEST', formatScore(Math.max(view.high, final)), left + 128, top + 54, 106, pal);
  if (view.newBestAt !== null && (view.reducedMotion || Math.floor(state.overTime * 4) % 2 === 0))
    tag(ctx, 'NEW BEST', left + 190, top + 52, pal);
  const statsY = top + 128;
  miniStat(ctx, 'WAVE', String(Math.max(1, state.wave)), left + 44, statsY, pal);
  miniStat(ctx, 'MAX COMBO', `x${Math.floor(state.maxCombo)}`, left + 124, statsY, pal);
  miniStat(ctx, 'GRAZES', formatScore(state.grazes), left + 204, statsY, pal);
  const ready = canRestart(state);
  pill(
    ctx,
    'Space to play again',
    WORLD_W / 2,
    top + 176,
    200,
    ready ? pal.buttonActive : pal.stat,
    ready ? pal.onButton : pal.muted,
    pal,
  );
}

function miniStat(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  cx: number,
  y: number,
  pal: Palette,
): void {
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.font = `20px ${DISPLAY}`;
  ctx.fillText(value, cx, y);
  ctx.fillStyle = pal.muted;
  ctx.font = `700 9px ${BODY}`;
  ctx.fillText(label, cx, y + 14);
}

function scrim(ctx: CanvasRenderingContext2D, pal: Palette): void {
  ctx.globalAlpha = 0.45;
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
  w: number,
  pal: Palette,
): void {
  ctx.fillStyle = pal.stat;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 50, 9);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.font = `22px ${DISPLAY}`;
  ctx.fillText(value, x + w / 2, y + 27, w - 10);
  ctx.fillStyle = pal.muted;
  ctx.font = `700 9px ${BODY}`;
  ctx.fillText(label, x + w / 2, y + 42);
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
  panel(ctx, cx - w / 2, y, w, 34, fill, pal);
  centeredText(ctx, label, y + 23, `17px ${DISPLAY}`, text);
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

/** Card-coloured display text with an ink outline and drop, like the popup's headings. */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  pal: Palette,
): void {
  ctx.textAlign = 'center';
  outlinedTextAligned(ctx, text, x, y, size, pal, pal.card);
}

function outlinedTextAligned(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  pal: Palette,
  fill: string,
): void {
  ctx.font = `${size}px ${DISPLAY}`;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeText(text, x, y + 3);
  ctx.fillStyle = pal.ink;
  ctx.fillText(text, x, y + 3);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.lineJoin = 'miter';
}
