// @ts-check
// What is in the air: rain, snow, and the motes that lift off the grass when a hand goes through it.
// Drawn on a transparent canvas above the meadow.

import { css } from './look.js';

/** @typedef {import('./look.js').Palette} Palette */

/** @typedef {{ x: number, y: number, speed: number, size: number, phase: number }} Drop */
/** @typedef {{ x: number, y: number, vx: number, vy: number, life: number, size: number }} Mote */

const MAX_MOTES = 160;

export class Air {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('this browser cannot draw to a canvas');
    this.canvas = canvas;
    this.ctx = ctx;
    /** @type {Drop[]} */
    this.drops = [];
    /** @type {Mote[]} */
    this.motes = [];
    this.kind = '';
    this.width = 1;
    this.height = 1;
  }

  /** @param {number} width  CSS pixels @param {number} height @param {number} ratio */
  resize(width, height, ratio) {
    this.canvas.width = Math.max(1, Math.round(width * Math.min(ratio, 2)));
    this.canvas.height = Math.max(1, Math.round(height * Math.min(ratio, 2)));
  }

  /**
   * Sets what falls. Call when the weather or the field size changes.
   * @param {string} weather @param {number} width  Field units @param {number} height
   */
  setWeather(weather, width, height) {
    const falling = weather === 'rain' || weather === 'storm' || weather === 'snow';
    this.kind = falling ? weather : '';
    this.width = width;
    this.height = height;
    const per = weather === 'storm' ? 1300 : weather === 'rain' ? 2600 : 3000;
    const count = falling ? Math.min(900, Math.round((width * height) / per)) : 0;
    this.drops = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: weather === 'snow' ? 28 + Math.random() * 45 : 620 + Math.random() * 380,
      size: weather === 'snow' ? 1 + Math.random() * 1.6 : 9 + Math.random() * 9,
      phase: Math.random() * 6.28,
    }));
  }

  /**
   * A hand went through the grass here: lift a few motes.
   * @param {number} x @param {number} y @param {number} brushed  Blades newly touched this frame.
   */
  stir(x, y, brushed) {
    const count = Math.min(3, Math.ceil(brushed / 12));
    for (let i = 0; i < count && this.motes.length < MAX_MOTES; i++) {
      this.motes.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y - Math.random() * 20,
        vx: (Math.random() - 0.5) * 30,
        vy: -18 - Math.random() * 30,
        life: 1,
        size: 0.8 + Math.random() * 1.4,
      });
    }
  }

  /**
   * @param {number} dt  Seconds since the last frame.
   * @param {number} wind  Signed wind strength.
   * @param {Palette} pal
   * @param {number} t  Seconds, for the sway of snow.
   */
  draw(dt, wind, pal, t) {
    const { ctx, width: W, height: H } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.drops.length && !this.motes.length) return;
    ctx.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);

    if (this.kind === 'snow') {
      ctx.fillStyle = css(pal.fall, 0.85);
      ctx.beginPath();
      for (const d of this.drops) {
        d.y += d.speed * dt;
        d.x += (wind * 60 + Math.sin(t * 0.9 + d.phase) * 14) * dt;
        wrap(d, W, H);
        ctx.moveTo(d.x + d.size, d.y);
        ctx.arc(d.x, d.y, d.size, 0, 6.2832);
      }
      ctx.fill();
    } else if (this.kind) {
      const slant = wind * 0.45;
      ctx.strokeStyle = css(pal.fall, this.kind === 'storm' ? 0.5 : 0.38);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of this.drops) {
        d.y += d.speed * dt;
        d.x += d.speed * slant * dt;
        wrap(d, W, H);
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.size * slant, d.y - d.size);
      }
      ctx.stroke();
    }

    if (this.motes.length) {
      ctx.fillStyle = css(pal.seed, 0.9);
      for (const m of this.motes) {
        m.life -= dt * 0.7;
        m.x += (m.vx + wind * 70) * dt;
        m.y += m.vy * dt;
        m.vy += 6 * dt;
        ctx.globalAlpha = Math.max(0, m.life);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      this.motes = this.motes.filter((m) => m.life > 0);
    }
  }
}

/** @param {Drop} d @param {number} W @param {number} H */
function wrap(d, W, H) {
  if (d.y > H + 10) {
    d.y = -10;
    d.x = Math.random() * W;
  }
  if (d.x > W + 10) d.x -= W + 20;
  else if (d.x < -10) d.x += W + 20;
}
