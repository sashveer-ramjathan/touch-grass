// @ts-check
// Draws the animal that lives in a region. One body plan, varied by the region's traits: upright or
// on four legs, bushy tail, spines, armour, spots, pointed ears, a smile.

import { css, mix, rgb } from './look.js';

/** @typedef {import('./look.js').Region} Region */
/** @typedef {import('./look.js').Palette} Palette */

/** The sprite's size in field units, and where the animal's feet are inside it. */
export const SPRITE = { w: 132, h: 116, ox: 66, oy: 100 };

/** Moods, as numbered by the core. */
const WANDER = 1, CURIOUS = 2, PETTED = 3, STARTLED = 4, CURLED = 5, HIDDEN = 6;

const TAU = Math.PI * 2;
const SIZE = 1.15;

/**
 * Draws the resident with its feet at the origin. The caller sets the transform and clears first.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Region} region
 * @param {{ facing: number, mood: number }} state
 * @param {number} t  Seconds, for breathing, blinking and the walk.
 * @param {Palette} pal
 */
export function drawCritter(ctx, region, state, t, pal) {
  const tint = pal.tint;
  const fur = rgb(region.fur).map((v, i) => v * tint[i]);
  const coat = /** @type {import('./look.js').Rgb} */ (fur);
  const F = css(coat);
  const dark = css(mix(coat, [0.12 * tint[0], 0.08 * tint[1], 0.06 * tint[2]], 0.55));
  const belly = css(mix(coat, [tint[0], 0.98 * tint[1], 0.92 * tint[2]], 0.5));
  const soil = rgb(region.soil).map((v, i) => v * tint[i]);

  const ell = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry, rot = 0) => {
    ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  };
  const dot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => ell(x, y, r, r);
  const line = (/** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ x2, /** @type {number} */ y2) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const fill = (/** @type {string} */ style, /** @type {() => void} */ shape) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    shape();
    ctx.fill();
  };

  if (state.mood === HIDDEN) {
    // Gone down its burrow: only the mound and the hole are left.
    fill(css(/** @type {any} */ (soil)), () => ctx.ellipse(0, 3, 24, 9, 0, Math.PI, TAU));
    fill(css(/** @type {any} */ (soil.map((v) => v * 0.35))), () => ell(0, 1, 11, 3.2));
    return;
  }

  fill('rgba(0,0,0,0.22)', () => ell(0, 1, 22, 5));
  ctx.save();
  ctx.scale(SIZE, SIZE);
  ctx.lineCap = 'round';

  if (state.mood === CURLED) {
    ctx.translate(0, -15);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    if (!region.armor) {
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const a = (i * TAU) / 20 + Math.sin(t * 9) * 0.03;
        ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
      }
      ctx.stroke();
    }
    fill(F, () => dot(0, 0, 15));
    if (region.armor) {
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(-14, i * 5);
        ctx.quadraticCurveTo(0, i * 6.4, 14, i * 5);
      }
      ctx.stroke();
    }
    fill(belly, () => dot(7 * state.facing, 5, 4));
    ctx.restore();
    return;
  }

  const moving = state.mood === WANDER || state.mood === CURIOUS || state.mood === STARTLED;
  const loved = state.mood === PETTED;
  const alarmed = state.mood === STARTLED;
  const up = region.upright && !moving;
  const squash = loved ? 1 + Math.sin(t * 16) * 0.07 : 1 + Math.sin(t * 2.4) * 0.015;
  ctx.scale(state.facing * squash, 1 / squash);
  if (alarmed) {
    ctx.translate(0, -14);
    ctx.rotate(-0.22);
    ctx.translate(0, 14);
  }

  const hx = up ? 2 : 17;
  const hy = (up ? -50 : -22) + (!moving && !up ? Math.sin(t * 0.9) * 1.2 : 0);
  const blink = Math.sin(t * 0.7 + 1) > 0.985;

  if (region.tail) {
    fill(F, () => ell(-24, -15, 13, 6, -0.5 + Math.sin(t * (loved ? 14 : 3)) * 0.2));
    fill(belly, () => dot(-33, -20, 4.5));
  } else if (!region.spiky) {
    ctx.strokeStyle = F;
    ctx.lineWidth = 3.4;
    const wag = Math.sin(t * (loved ? 16 : 2.5)) * 3;
    if (up) line(-8, -6, -20, -3 + wag);
    else line(-19, -12, -27, -15 + wag);
  }
  if (!up) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3.6;
    const stride = moving ? Math.sin(t * 22) * 5 : 0;
    line(-11, -5, -11 - stride, 0);
    line(10, -5, 10 + stride, 0);
  }
  fill(F, () => (up ? ell(0, -23, 12, 23) : ell(0, -14, 21, 14)));
  fill(belly, () => (up ? ell(3, -21, 7, 16) : ell(3, -8, 14, 7)));
  if (region.spots) {
    fill(dark, () => {
      for (const [x, y] of [[-12, -18], [-5, -22], [3, -20], [-9, -11], [0, -14], [9, -17], [-15, -13]]) dot(x, y, 1.6);
    });
  }
  if (region.armor) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      ctx.moveTo(i * 5.4, -27 + Math.abs(i) * 1.4);
      ctx.lineTo(i * 5.8, -6);
    }
    ctx.stroke();
  }
  if (up) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.4;
    line(5, -34, 10, -25);
    line(-1, -34, 4, -24);
  }
  if (region.spiky) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const a = 3.25 + i * 0.28;
      ctx.moveTo(Math.cos(a) * 19 - 2, -14 + Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a) * 27 - 2, -14 + Math.sin(a) * 20);
    }
    ctx.stroke();
  }

  const twitch = Math.sin(t * 1.3) > 0.96 ? 2 : 0;
  fill(F, () => {
    if (region.pointy) {
      ctx.moveTo(hx - 9, hy - 5);
      ctx.lineTo(hx - 6 - twitch, hy - 19);
      ctx.lineTo(hx, hy - 9);
      ctx.lineTo(hx + 5, hy - 19);
      ctx.lineTo(hx + 8, hy - 5);
    } else if (!region.spiky) {
      dot(hx - 6, hy - 9 - twitch * 0.5, 4);
      dot(hx + 5, hy - 9, 4);
    }
    dot(hx, hy, region.smile ? 12 : 11);
  });
  fill(belly, () => ell(hx + 6, hy + 3, 6, 4.5));

  ctx.fillStyle = dark;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.6;
  if (loved || blink) {
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 2);
    ctx.lineTo(hx + 2, hy - 1.5);
    ctx.moveTo(hx + 5, hy - 2);
    ctx.lineTo(hx + 8, hy - 2.5);
    ctx.stroke();
  } else {
    const r = alarmed ? 2.7 : 1.9;
    fill(dark, () => {
      dot(hx, hy - 2, r);
      dot(hx + 7, hy - 2.5, r);
    });
    fill('#fff', () => {
      dot(hx + 0.6, hy - 2.6, 0.6);
      dot(hx + 7.6, hy - 3.1, 0.6);
    });
  }
  fill(dark, () => dot(hx + 11, hy + 2 + Math.sin(t * 9) * 0.5, 2));
  if (region.smile || loved) {
    ctx.strokeStyle = dark;
    ctx.beginPath();
    ctx.arc(hx + 6, hy + 3, 4, 0.2, 2.2);
    ctx.stroke();
  }
  ctx.restore();
}
