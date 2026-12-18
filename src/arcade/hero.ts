import type { Palette } from './render';

export interface HeroPose {
  ducking: boolean;
  airborne: boolean;
  /** Distance run, drives the leg cycle. */
  stride: number;
  /** Run is over: the hero looks dazed. */
  dazed: boolean;
}

/**
 * The hero: the "DD" card on stubby legs. Kept in one function so a future mascot can replace it.
 * (x, top) is the top-left of the body box; w/h match the engine's hitbox.
 */
export function drawHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  w: number,
  h: number,
  pose: HeroPose,
  pal: Palette,
): void {
  const legH = pose.ducking ? 4 : 7;
  const bodyH = h - legH;
  drawLegs(ctx, x, top + bodyH, w, legH, pose, pal);

  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.back;
  ctx.beginPath();
  ctx.roundRect(x, top, w, bodyH, 5);
  ctx.fill();
  drawLattice(ctx, x, top, w, bodyH, pal);
  // The lattice replaced the current path (save/restore does not keep paths), so trace it again.
  ctx.beginPath();
  ctx.roundRect(x, top, w, bodyH, 5);
  ctx.stroke();

  drawFace(ctx, x + w / 2 + 1, top + bodyH / 2, Math.min(w, bodyH) * 0.36, pose, pal);
}

function drawLattice(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: Palette,
): void {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = pal.backLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += 7) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d + h, y + h);
    ctx.moveTo(x + d + h, y);
    ctx.lineTo(x + d, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  pose: HeroPose,
  pal: Palette,
): void {
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.35, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const eyeY = cy - r * 0.1;
  for (const ex of [cx - r * 0.5, cx + r * 0.55]) {
    if (pose.dazed) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, eyeY - 2);
      ctx.lineTo(ex + 2, eyeY + 2);
      ctx.moveTo(ex + 2, eyeY - 2);
      ctx.lineTo(ex - 2, eyeY + 2);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.ellipse(ex + 1, eyeY, 1.8, pose.ducking ? 1.4 : 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLegs(
  ctx: CanvasRenderingContext2D,
  x: number,
  hip: number,
  w: number,
  legH: number,
  pose: HeroPose,
  pal: Palette,
): void {
  const swing = pose.airborne || pose.dazed ? 0 : Math.sin(pose.stride / 9) * 4;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const legs: [number, number][] = [
    [x + w * 0.3, swing],
    [x + w * 0.7, -swing],
  ];
  for (const [lx, dx] of legs) {
    const footY = hip + legH - (pose.airborne ? 2 : Math.max(0, -dx) * 0.4);
    ctx.beginPath();
    ctx.moveTo(lx, hip);
    ctx.lineTo(lx + dx * 0.5, footY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(lx + dx * 0.5 + 2, footY, 3.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}
