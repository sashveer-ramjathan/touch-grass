// @ts-check
// The meadow in a page. The Rust core (WebAssembly) simulates; this module feeds it time and the
// pointer, hands its blades to a renderer, and keeps the controls and the saved progress in step.

import init, { Game, Meadow, regionsJson } from './pkg/grass_wasm.js';
import { SPRITE, drawCritter } from './critter.js';
import { GlRenderer } from './gl.js';
import * as host from './host.js';
import { TIMES, WEATHERS, palette, timeNow } from './look.js';
import { SoftRenderer } from './soft.js';
import { buildUi } from './ui.js';
import { Air } from './weather.js';

/** @typedef {import('./look.js').Region} Region */

/** The view is scaled so that about this many field units fit top to bottom, whatever its size. */
const DESIGN_HEIGHT = 420;
/** The software renderer is asked for this share of the blades. */
const SOFT_DETAIL = 0.7;
const MIN_DETAIL = 0.35;
const MOODS = ['idle', 'wandering', 'curious', 'happy', 'startled', 'curled up', 'hiding'];
const SAVE_EVERY_MS = 5000;

/** Today as a day number. Counted in UTC, as the terminal app does, so both agree on the streak. */
function today() {
  return Math.floor(Date.now() / 86400000);
}

/** @param {string} noun */
const a = (noun) => (/^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`);

/** @param {number} n */
const withCommas = (n) => Math.round(n).toLocaleString('en-US');

/**
 * Starts the meadow inside `root`.
 * @param {HTMLElement} root
 */
export async function start(root) {
  await init();
  /** @type {Region[]} */
  const regions = JSON.parse(regionsJson());
  const bySlug = new Map(regions.map((region) => [region.slug, region]));

  let settings = host.readSettings(null);
  const connected = await host.connect((next) => {
    const before = settings;
    settings = next;
    if (next.renderer !== before.renderer) chooseRenderer();
    if (next.region && next.region !== before.region) on.region(next.region);
  });
  settings = connected.settings;
  const game = new Game(connected.progress);
  game.checkIn(today());

  const saved = host.loadView();
  const view = {
    region: [settings.region, saved.region, game.lastRegion(), regions[0].slug].find((slug) => slug && bySlug.has(slug)) ?? regions[0].slug,
    weather: WEATHERS.includes(/** @type {any} */ (saved.weather)) ? /** @type {string} */ (saved.weather) : 'breeze',
    time: TIMES.includes(/** @type {any} */ (saved.time)) ? /** @type {string} */ (saved.time) : 'auto',
    tool: saved.tool === 'shears' || (saved.tool === 'water' && game.waterUnlocked()) ? saved.tool : 'hand',
    windDir: 1,
  };

  /** @type {import('./ui.js').Handlers} */
  const on = {
    region(slug) {
      if (!bySlug.has(slug) || slug === view.region) return;
      view.region = slug;
      regrow();
      const info = /** @type {Region} */ (bySlug.get(slug));
      ui.say(`${info.coord} · ${a(info.resident)} lives here`);
    },
    weather(slug) {
      view.weather = slug;
      applyAir();
    },
    time(slug) {
      view.time = slug;
      applyAir();
    },
    tool(slug) {
      if (slug === 'water' && !game.waterUnlocked()) {
        ui.say('The watering can unlocks at level 2');
        return;
      }
      view.tool = slug;
      ui.setTool(view.tool, game.waterUnlocked());
      host.saveView(view);
    },
    wind() {
      view.windDir = -view.windDir;
      applyAir();
    },
  };
  const ui = buildUi(root, regions, on);
  const air = new Air(ui.air);

  /** @type {GlRenderer | SoftRenderer} */
  let renderer;
  /** @type {Meadow | undefined} */
  let meadow;
  let detail = 1;
  let scale = 1;
  let width = 1;
  let height = 1;
  let frontStart = 0;
  let pal = palette(regions[0], 'day', 'clear');
  let shownTime = 'day';

  const sprite = document.createElement('canvas');
  const spriteCtx = /** @type {CanvasRenderingContext2D} */ (sprite.getContext('2d', { willReadFrequently: true }));
  let spriteScale = 2;

  function region() {
    return /** @type {Region} */ (bySlug.get(view.region));
  }

  /** Picks the GPU if there is one worth using, and the 2D canvas otherwise. */
  function chooseRenderer() {
    const wanted = settings.renderer;
    /** @type {GlRenderer | undefined} */
    let gpu;
    if (wanted !== 'software') {
      try {
        const canvas = ui.freshScene();
        const made = new GlRenderer(canvas, { strict: wanted === 'auto' });
        canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => made.setUp());
        gpu = made;
      } catch (problem) {
        if (wanted === 'gpu') ui.say('The GPU is not available here, so the meadow is drawn in software');
        console.warn('touch-grass: no GPU renderer:', problem);
      }
    }
    renderer = gpu ?? new SoftRenderer(ui.freshScene());
    detail = gpu ? 1 : SOFT_DETAIL;
    regrow();
  }

  /** Grows a new field for the current region at the current size. */
  function regrow() {
    const box = ui.stage.getBoundingClientRect();
    const cssWidth = Math.max(160, box.width);
    const cssHeight = Math.max(100, box.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    scale = Math.min(3, Math.max(0.7, cssHeight / DESIGN_HEIGHT));
    width = cssWidth / scale;
    height = cssHeight / scale;
    renderer.resize(cssWidth, cssHeight, ratio);
    air.resize(cssWidth, cssHeight, ratio);

    spriteScale = Math.min(4, Math.max(1, Math.ceil(scale * ratio)));
    sprite.width = SPRITE.w * spriteScale;
    sprite.height = SPRITE.h * spriteScale;

    meadow?.free();
    meadow = new Meadow(view.region, width, height, 7, detail);
    frontStart = meadow.frontStart();
    game.visit(view.region);
    pointer.inside = false;
    ui.setPlace(region());
    ui.setTool(view.tool, game.waterUnlocked());
    applyAir();
  }

  /** Applies the weather, the time of day and the wind direction to the field and the colours. */
  function applyAir() {
    shownTime = view.time === 'auto' ? timeNow() : view.time;
    pal = palette(region(), shownTime, view.weather);
    meadow?.setWeather(view.weather);
    meadow?.setWindDir(view.windDir);
    air.setWeather(view.weather, width, height);
    ui.setAir(view.weather, view.time, view.windDir);
    host.saveView(view);
  }

  // The pointer, in field units, with its speed in units a second.
  const pointer = { inside: false, down: false, x: 0, y: 0, vx: 0, vy: 0, movedAt: 0 };
  /** @param {PointerEvent} event */
  function track(event) {
    const box = ui.air.getBoundingClientRect();
    const x = (event.clientX - box.left) / scale;
    const y = (event.clientY - box.top) / scale;
    const now = performance.now();
    const gap = Math.max(4, now - pointer.movedAt);
    if (pointer.inside && gap < 120) {
      pointer.vx += (((x - pointer.x) / gap) * 1000 - pointer.vx) * 0.5;
      pointer.vy += (((y - pointer.y) / gap) * 1000 - pointer.vy) * 0.5;
    } else {
      pointer.vx = pointer.vy = 0;
    }
    Object.assign(pointer, { inside: true, x, y, movedAt: now });
  }
  ui.air.addEventListener('pointermove', track);
  ui.air.addEventListener('pointerdown', (event) => {
    ui.stage.focus({ preventScroll: true });
    ui.air.setPointerCapture(event.pointerId);
    track(event);
    pointer.down = true;
  });
  const release = (/** @type {PointerEvent} */ event) => {
    pointer.down = false;
    // A finger that lifts is gone; a mouse that lets go is still hovering.
    if (event.pointerType !== 'mouse' || event.type === 'pointercancel') pointer.inside = false;
  };
  ui.air.addEventListener('pointerup', release);
  ui.air.addEventListener('pointercancel', release);
  ui.air.addEventListener('pointerleave', () => {
    if (!pointer.down) pointer.inside = false;
    save();
  });

  ui.stage.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const after = (/** @type {readonly string[]} */ list, /** @type {string} */ current, step = 1) =>
      list[(list.indexOf(current) + step + list.length) % list.length];
    const key = event.key.toLowerCase();
    if (key === '1') on.tool('hand');
    else if (key === '2') on.tool('shears');
    else if (key === '3') on.tool('water');
    else if (key === 'r') on.region(after(regions.map((r) => r.slug), view.region, event.shiftKey ? -1 : 1));
    else if (key === 'w') on.weather(after(WEATHERS, view.weather));
    else if (key === 't') on.time(after(['auto', ...TIMES], view.time));
    else if (key === 'd') on.wind();
    else return;
    event.preventDefault();
  });


  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(regrow, 120);
  }).observe(ui.stage);

  let dirty = false;
  let savedAt = performance.now();
  function save() {
    if (!dirty) return;
    dirty = false;
    savedAt = performance.now();
    host.saveProgress(game.json(), { level: game.level(), streak: game.streak(), brushed: game.brushed() });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);

  chooseRenderer();

  let then = performance.now();
  let clock = 0;
  let frames = 0;
  let windowStart = then;
  let slowWindows = 0;
  let fps = 0;
  let statsAt = 0;

  /** @param {number} now */
  function frame(now) {
    requestAnimationFrame(frame);
    if (!meadow) return;
    const interval = settings.frameRate > 0 ? 1000 / settings.frameRate : 0;
    const elapsed = now - then;
    // Two milliseconds of slack: a 60 Hz display must not miss a 60-a-second target by a hair.
    if (interval && elapsed < interval - 2) return;
    then = interval && elapsed > interval ? now - (elapsed % interval) : now;
    const dt = Math.min(elapsed, 100) / 1000;
    clock += dt;

    if (pointer.inside) {
      if (now - pointer.movedAt > 90) {
        pointer.vx *= 0.6;
        pointer.vy *= 0.6;
      }
      meadow.setPointer(pointer.x, pointer.y, pointer.vx, pointer.vy, pointer.down, view.tool);
    } else {
      meadow.clearPointer();
    }

    const [brushed, cut, watered, pets, startled, level] = meadow.step(dt, game);
    if (brushed || cut || watered || pets || startled) dirty = true;
    if (brushed && pointer.inside) air.stir(pointer.x, pointer.y, brushed);
    if (startled) ui.say(`You startled the ${region().resident}. Slower next time`);
    else if (pets) ui.say(`The ${region().resident} likes that`);
    if (level) {
      ui.say(level === 2 ? 'Level 2: the watering can is yours' : `Level ${level}`);
      ui.setTool(view.tool, game.waterUnlocked());
    }

    const blades = meadow.blades();
    const [rx, ry, facing, hop, mood] = meadow.resident();
    spriteCtx.setTransform(1, 0, 0, 1, 0, 0);
    spriteCtx.clearRect(0, 0, sprite.width, sprite.height);
    spriteCtx.setTransform(spriteScale, 0, 0, spriteScale, SPRITE.ox * spriteScale, SPRITE.oy * spriteScale);
    drawCritter(spriteCtx, region(), { facing, mood }, clock, pal);

    renderer.draw({
      width,
      height,
      horizon: region().horizon,
      blades,
      count: blades.length / 8,
      frontStart,
      palette: pal,
      time: clock,
      wind: meadow.wind(),
      skyline: regions.indexOf(region()) * 1.7 + 0.4,
      sprite,
      spriteBox: { x: rx - SPRITE.ox, y: ry - hop - SPRITE.oy, w: SPRITE.w, h: SPRITE.h },
    });
    air.draw(dt, meadow.wind(), pal, clock);

    frames++;
    if (now - windowStart >= 1000) {
      fps = (frames * 1000) / (now - windowStart);
      frames = 0;
      windowStart = now;
      // If the machine cannot keep up, ask the field for fewer blades instead of dropping frames.
      const target = settings.frameRate > 0 ? settings.frameRate : 60;
      slowWindows = fps < target * 0.7 && !document.hidden ? slowWindows + 1 : 0;
      if (slowWindows >= 3 && detail > MIN_DETAIL) {
        detail = Math.max(MIN_DETAIL, detail * 0.75);
        slowWindows = 0;
        regrow();
      }
      if (view.time === 'auto' && timeNow() !== shownTime) applyAir();
    }
    if (now - statsAt > 250) {
      statsAt = now;
      const [have, need] = game.levelProgress();
      ui.setStats({
        level: game.level(),
        have,
        need,
        streak: game.streak(),
        resident: region().resident,
        trust: game.trust(view.region),
        mood: MOODS[mood] ?? '',
      });
      ui.setPerf(
        settings.showStats
          ? `${renderer.kind === 'gpu' ? 'GPU' : 'Software'} · ${Math.round(fps)} fps · ${withCommas(blades.length / 8)} blades${detail < 1 ? ` · detail ${Math.round(detail * 100)}%` : ''} · ${withCommas(game.brushed())} brushed`
          : '',
      );
    }
    if (dirty && now - savedAt > SAVE_EVERY_MS) save();
  }
  requestAnimationFrame(frame);
}
