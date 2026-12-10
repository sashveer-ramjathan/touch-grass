// @ts-check
// The renderer for machines without a usable GPU. It draws the same scene with the 2D canvas: one
// stroked curve per blade, a whole depth row per path. It is asked for fewer blades than the GPU.

import { css, mix } from './look.js';

/** @typedef {import('./gl.js').Scene} Scene */

export class SoftRenderer {
  kind = /** @type {const} */ ('software');
  lost = false;

  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('this browser cannot draw to a canvas');
    this.canvas = canvas;
    this.ctx = ctx;
  }

  setUp() {}

  /** @param {number} width @param {number} height @param {number} ratio */
  resize(width, height, ratio) {
    // Software drawing pays for every pixel, so it never draws at more than one pixel per CSS pixel.
    const scale = Math.min(ratio, 1);
    this.canvas.width = Math.max(1, Math.round(width * scale));
    this.canvas.height = Math.max(1, Math.round(height * scale));
  }

  /** @param {Scene} scene */
  draw(scene) {
    const { ctx } = this;
    const pal = scene.palette;
    const { width: W, height: H } = scene;
    const hz = H * scene.horizon;
    ctx.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);

    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, css(pal.top));
    sky.addColorStop(1, css(pal.bottom));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, hz + 1);
    if (pal.discOn > 0) {
      ctx.fillStyle = css(pal.disc, pal.discOn);
      ctx.beginPath();
      ctx.arc(W * pal.discAt[0], hz * pal.discAt[1], H * 0.034, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [colour, height, stretch, seed] of /** @type {const} */ ([
      [pal.hillFar, 0.085, 1, scene.skyline],
      [pal.hillNear, 0.04, 1.7, scene.skyline * 1.9 + 1],
    ])) {
      ctx.fillStyle = css(colour);
      ctx.beginPath();
      ctx.moveTo(0, hz);
      for (let px = 0; px <= W; px += 8) {
        const x = (px / H) * stretch + (stretch > 1 ? 4 : 0);
        const ridge = height * (0.55 + 0.3 * Math.sin(x * 4.3 + seed) + 0.15 * Math.sin(x * 10.7 + seed * 2.7));
        ctx.lineTo(px, hz - ridge * H);
      }
      ctx.lineTo(W, hz);
      ctx.fill();
    }
    const ground = ctx.createLinearGradient(0, hz, 0, H);
    ground.addColorStop(0, css(pal.groundFar));
    ground.addColorStop(1, css(pal.groundNear));
    ctx.fillStyle = ground;
    ctx.fillRect(0, hz, W, H - hz);

    ctx.lineCap = 'round';
    const front = Math.min(Math.max(scene.frontStart, 0), scene.count);
    this.grass(scene, 0, front);
    const box = scene.spriteBox;
    ctx.drawImage(scene.sprite, box.x, box.y, box.w, box.h);
    this.grass(scene, front, scene.count);
  }

  /**
   * Strokes blades `first` up to `end`, one path per depth row, then fills their seed heads.
   * @param {Scene} scene @param {number} first @param {number} end
   */
  grass(scene, first, end) {
    const { ctx } = this;
    const pal = scene.palette;
    const b = scene.blades;
    let i = first;
    while (i < end) {
      const row = b[i * 8 + 7] % 16;
      const depth = row / 8;
      let widths = 0;
      let count = 0;
      const start = i;
      ctx.beginPath();
      for (; i < end && b[i * 8 + 7] % 16 === row; i++) {
        const o = i * 8;
        const rx = b[o], ry = b[o + 1], tx = b[o + 4], ty = b[o + 5];
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(2 * b[o + 2] - 0.5 * (rx + tx), 2 * b[o + 3] - 0.5 * (ry + ty), tx, ty);
        widths += b[o + 6];
        count++;
      }
      ctx.strokeStyle = css(mix(mix(pal.base, pal.tips, 0.55), pal.haze, (1 - depth) * 0.42));
      ctx.lineWidth = Math.max(0.6, (widths / count) * 0.7);
      ctx.stroke();

      ctx.fillStyle = css(mix(pal.seed, pal.haze, (1 - depth) * 0.42));
      ctx.beginPath();
      const size = 1 + 1.8 * depth;
      for (let k = start; k < i; k++) {
        const tag = b[k * 8 + 7];
        if (tag >= 32 || Math.floor(tag / 16) % 2 === 0) continue;
        const x = b[k * 8 + 4], y = b[k * 8 + 5];
        ctx.moveTo(x + size, y);
        ctx.ellipse(x, y - size, size, size * 2.2, 0, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
}
