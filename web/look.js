// @ts-check
// Light and colour: what the sky, the grass and the ground look like for a region at a time of
// day in a given weather. Both renderers draw from the palette this builds.

/** @typedef {[number, number, number]} Rgb  Red, green and blue, each 0 to 1. */

/**
 * @typedef {object} Region  One entry of the core's `regionsJson()`.
 * @property {string} slug
 * @property {string} label
 * @property {string} coord
 * @property {string} resident
 * @property {string} stamp
 * @property {number} horizon
 * @property {[string, string, string]} grass
 * @property {string} soil
 * @property {string} seed
 * @property {string} fur
 * @property {boolean} upright
 * @property {boolean} tail
 * @property {boolean} spiky
 * @property {boolean} pointy
 * @property {boolean} armor
 * @property {boolean} spots
 * @property {boolean} smile
 */

/**
 * @typedef {object} Palette
 * @property {Rgb} top        Sky at the top of the view.
 * @property {Rgb} bottom     Sky at the horizon.
 * @property {Rgb} tips       Sunlit blade tips.
 * @property {Rgb} body       The body of a blade.
 * @property {Rgb} base       The shaded base of a blade.
 * @property {Rgb} haze       What distance fades the grass towards.
 * @property {Rgb} shine      Added where a blade is bent over, so wind shows as a pale wave.
 * @property {Rgb} seed
 * @property {Rgb} groundFar
 * @property {Rgb} groundNear
 * @property {Rgb} hillFar
 * @property {Rgb} hillNear
 * @property {Rgb} cloud
 * @property {number} cover   Cloud cover, 0 to 1.
 * @property {Rgb} disc       The sun or moon.
 * @property {[number, number]} discAt  Its place: x across the view, y as a fraction of the sky.
 * @property {number} discOn  0 when clouds hide it.
 * @property {number} stars   0 to 1.
 * @property {Rgb} tint       What the light does to anything else drawn in the scene.
 * @property {Rgb} fall       Rain or snow.
 */

export const TIMES = /** @type {const} */ (['dawn', 'day', 'dusk', 'night']);
export const WEATHERS = /** @type {const} */ (['clear', 'breeze', 'rain', 'storm', 'snow']);

/** @type {Record<string, { top: string, bottom: string, tint: Rgb, disc: string, at: [number, number], stars: number }>} */
const SKY = {
  dawn: { top: '#f2a27e', bottom: '#fbe2c6', tint: [1, 0.86, 0.78], disc: '#fff1c9', at: [0.16, 0.84], stars: 0 },
  day: { top: '#5fb0ec', bottom: '#d3ecf8', tint: [1, 1, 1], disc: '#fff8d6', at: [0.7, 0.3], stars: 0 },
  dusk: { top: '#3b3a78', bottom: '#f08a5d', tint: [0.8, 0.62, 0.72], disc: '#ffc27a', at: [0.86, 0.86], stars: 0.15 },
  night: { top: '#060a1c', bottom: '#1a2547', tint: [0.27, 0.34, 0.58], disc: '#e8ecff', at: [0.76, 0.26], stars: 1 },
};

/** @type {Record<string, { cover: number, cloud: string, veil: number, dim: number }>} */
const WEATHER = {
  clear: { cover: 0.12, cloud: '#ffffff', veil: 0, dim: 1 },
  breeze: { cover: 0.3, cloud: '#ffffff', veil: 0, dim: 1 },
  rain: { cover: 0.8, cloud: '#8e99a6', veil: 0.55, dim: 0.82 },
  storm: { cover: 1, cloud: '#565f6e', veil: 0.78, dim: 0.62 },
  snow: { cover: 0.75, cloud: '#dfe5ec', veil: 0.6, dim: 0.96 },
};

/** @param {string} css  `#rrggbb` @returns {Rgb} */
export function rgb(css) {
  const n = parseInt(css.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** @param {Rgb} a @param {Rgb} b @param {number} t @returns {Rgb} */
export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** @param {Rgb} a @param {Rgb} b @returns {Rgb} */
const times = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** @param {Rgb} c @param {number} [alpha] */
export function css(c, alpha = 1) {
  const byte = (/** @type {number} */ v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `rgba(${byte(c[0])},${byte(c[1])},${byte(c[2])},${alpha})`;
}

/**
 * The time of day by the clock on the wall.
 * @param {Date} [now]
 * @returns {typeof TIMES[number]}
 */
export function timeNow(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

/**
 * @param {Region} region
 * @param {string} time     One of TIMES.
 * @param {string} weather  One of WEATHERS.
 * @returns {Palette}
 */
export function palette(region, time, weather) {
  const sky = SKY[time] ?? SKY.day;
  const air = WEATHER[weather] ?? WEATHER.clear;
  /** @type {Rgb} */
  const tint = [sky.tint[0] * air.dim, sky.tint[1] * air.dim, sky.tint[2] * air.dim];
  // Clouds take the colour of the light as well: a storm at night is not grey, it is nearly black.
  const cloud = times(rgb(air.cloud), mix([1, 1, 1], sky.tint, 0.8));
  const top = mix(rgb(sky.top), cloud, air.veil);
  const bottom = mix(rgb(sky.bottom), cloud, air.veil * 0.85);
  /** @type {Rgb} */
  const white = [0.93, 0.95, 0.97];
  const snow = weather === 'snow' ? 1 : 0;
  const lit = (/** @type {string} */ hex, frost = 0) => times(mix(rgb(hex), white, frost * snow), tint);
  const [tips, body, base] = region.grass;
  const soil = lit(region.soil, 0.55);
  const shade = lit(base, 0.3);
  return {
    top,
    bottom,
    tips: lit(tips, 0.45),
    body: lit(body, 0.2),
    base: shade,
    haze: mix(lit(tips, 0.4), bottom, 0.6),
    shine: times([0.2, 0.22, 0.14], tint),
    seed: lit(region.seed, 0.3),
    groundFar: mix(lit(body, 0.5), bottom, 0.25),
    groundNear: times(mix(shade, soil, 0.3), [0.6, 0.6, 0.6]),
    hillFar: mix(lit(body, 0.5), bottom, 0.72),
    hillNear: mix(lit(base, 0.5), bottom, 0.45),
    cloud,
    cover: air.cover,
    disc: rgb(sky.disc),
    discAt: sky.at,
    discOn: air.veil > 0.5 ? 0 : 1 - air.veil,
    stars: sky.stars * (1 - air.veil),
    tint,
    fall: snow ? times(white, mix([1, 1, 1], tint, 0.5)) : mix([0.75, 0.82, 0.92], tint, 0.4),
  };
}
