import type { Palette } from './render';
import { HITBOX_R } from './world';

export interface HeroPose {
  /** Bank angle in radians (from horizontal speed). */
  bank: number;
  /** Seconds, drives the thruster flicker and the orbiting chips (0 when motion is reduced). */
  time: number;
  /** Shot level 1-4: one orbiting chip per level above 1. */
  power: number;
  focus: boolean;
}

export const HERO_W = 18;
export const HERO_H = 24;

/**
 * The player's ship: the "DD" card flying face-down, with a chip-flame thruster. Kept in one
 * function so a future mascot can replace it. (cx, cy) is the centre, where the core marks the
 * hitbox.
 */
export function drawHero(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pose: HeroPose,
  pal: Palette,
): void {
  drawOrbit(ctx, cx, cy, pose, pal);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pose.bank);

  // Thruster: a flickering flame under the card.
  const flick = 1 + Math.sin(pose.time * 40) * 0.18;
  ctx.fillStyle = pal.chip2;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5, HERO_H / 2 - 2);
  ctx.quadraticCurveTo(0, HERO_H / 2 + 14 * flick, 5, HERO_H / 2 - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(-2.5, HERO_H / 2 - 1);
  ctx.quadraticCurveTo(0, HERO_H / 2 + 7 * flick, 2.5, HERO_H / 2 - 1);
  ctx.closePath();
  ctx.fill();

  // Little wings: two chips riveted to the card's sides.
  ctx.fillStyle = pal.accent;
  ctx.lineWidth = 2;
  for (let side = -1; side <= 1; side += 2) {
    ctx.beginPath();
    ctx.moveTo(side * (HERO_W / 2 - 1), -2);
    ctx.lineTo(side * (HERO_W / 2 + 7), 8);
    ctx.lineTo(side * (HERO_W / 2 - 1), 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Card body: the DD card back.
  const x = -HERO_W / 2;
  const y = -HERO_H / 2;
  ctx.fillStyle = pal.back;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, HERO_W, HERO_H, 4);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = pal.backLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let d = -HERO_H; d < HERO_W + HERO_H; d += 6) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d + HERO_H, y + HERO_H);
    ctx.moveTo(x + d + HERO_H, y);
    ctx.lineTo(x + d, y + HERO_H);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, HERO_W, HERO_H, 4);
  ctx.stroke();

  // Face window with two eyes looking up the table, above the core.
  ctx.fillStyle = pal.card;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -7, 6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  for (let ex = -2.5; ex <= 2.5; ex += 5) {
    ctx.beginPath();
    ctx.ellipse(ex, -7, 1.1, pose.focus ? 0.7 : 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawCore(ctx, cx, cy, pose.focus, pal);
}

/**
 * The ship's core, drawn upright on top of everything: the bright dot is exactly the hitbox, in an
 * ink socket with four sight marks pointing at it. Only the dot can be hit; the rest of the ship
 * is safe, so bullets can pass through the wings and card.
 */
function drawCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  focus: boolean,
  pal: Palette,
): void {
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, HITBOX_R + 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Sight marks either side (clear of the face above and the thruster below); longer in focus.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const inner = HITBOX_R + 3.2;
  const outer = inner + (focus ? 5 : 2.8);
  for (let side = -1; side <= 1; side += 2) {
    ctx.moveTo(cx + side * inner, cy);
    ctx.lineTo(cx + side * outer, cy);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.arc(cx, cy, HITBOX_R, 0, Math.PI * 2);
  ctx.fill();
}

/** Orbiting option chips show the shot level at a glance. */
function drawOrbit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pose: HeroPose,
  pal: Palette,
): void {
  const n = Math.max(0, Math.min(3, pose.power - 1));
  if (n === 0) return;
  const radius = pose.focus ? 13 : 19;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.ink;
  for (let i = 0; i < n; i++) {
    const a = pose.time * 3 + (i * Math.PI * 2) / n;
    const ox = cx + Math.cos(a) * radius;
    const oy = cy + 4 + Math.sin(a) * radius * 0.45;
    ctx.fillStyle = pal.chip1;
    ctx.beginPath();
    ctx.arc(ox, oy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.arc(ox, oy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
