// @ts-check
// The meadow in a page. The Rust core (WebAssembly) simulates; this module feeds it time and the
// pointer, hands its blades to a renderer, and keeps the controls and the saved progress in step.

import init, { Game, Meadow, liveSky, regionsJson } from './pkg/grass_wasm.js';
import { SPRITE, drawCritter } from './critter.js';
import { GlRenderer } from './gl.js';
import * as host from './host.js';
import { TIMES, WEATHERS, palette, timeNow } from './look.js';
import { REFRESH_MS, fetchSky, findPlaces, locate, minutesNow, sunIsUp } from './sky.js';
import { SoftRenderer } from './soft.js';
import { Sound } from './sound.js';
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
/** Seconds in the grass, while Claude is at its limit, that count as a break. */
const BREAK_SECS = 60;
/** A limit lasts at most this long: after that the note of it is stale. */
const LIMIT_WINDOW_SECS = 5 * 60 * 60;

/** Today as a day number. Counted in UTC, as the terminal app does, so both agree on the streak. */
function today() {
  return Math.floor(Date.now() / 86400000);
}

/** @param {unknown} value @returns {value is import('./sky.js').Place} */
function isPlace(value) {
  const place = /** @type {Record<string, unknown> | null} */ (typeof value === 'object' ? value : null);
  return !!place && typeof place.short === 'string' && Number.isFinite(place.latitude) && Number.isFinite(place.longitude);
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
  /** @type {Game | undefined} */
  let started;
  /** When a Claude limit was reached (seconds since 1970), while a break during it can still pay. */
  let limit = 0;
  let breakSecs = 0;
  const connected = await host.connect({
    settings(next) {
      const before = settings;
      settings = next;
      if (next.renderer !== before.renderer) chooseRenderer();
      if (next.region && next.region !== before.region) on.region(next.region);
      if (next.city !== before.city) on.city(next.city);
    },
    merge(json, reply) {
      if (!started?.merge(json) || !reply) return;
      dirty = true;
      save();
    },
    limit(when) {
      if (when !== limit) breakSecs = 0;
      limit = when;
    },
  });
  settings = connected.settings;
  limit = connected.limit;
  const game = new Game(connected.progress);
  started = game;
  game.checkIn(today());

  const saved = host.loadView();
  const view = {
    region: [settings.region, saved.region, game.lastRegion(), regions[0].slug].find((slug) => slug && bySlug.has(slug)) ?? regions[0].slug,
    weather: saved.weather === 'live' || WEATHERS.includes(/** @type {any} */ (saved.weather)) ? /** @type {string} */ (saved.weather) : 'breeze',
    time: TIMES.includes(/** @type {any} */ (saved.time)) ? /** @type {string} */ (saved.time) : 'auto',
    tool: saved.tool === 'shears' || (saved.tool === 'water' && game.waterUnlocked()) ? saved.tool : 'hand',
    windDir: 1,
    /** The city whose real weather "live" shows. */
    city: typeof saved.city === 'string' && saved.city ? saved.city : settings.city,
    /** The place picked from the suggestions for that city, if one was. */
    place: typeof saved.city === 'string' && saved.city && isPlace(saved.place) ? saved.place : null,
    /** Off unless the player turned it on. */
    sound: saved.sound === true,
  };
  const sound = new Sound();
  /** @type {import('./sky.js').Sky | undefined} */
  let sky;
  let askingSky = false;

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
      if (slug !== 'live') return;
      if (!view.city) ui.askCity();
      else if (!sky || sky.city !== view.city) void lookUp();
      else ui.say(describe(sky));
    },
    places: (text) => findPlaces(text),
    async locate() {
      ui.setLocating(true);
      try {
        const place = await locate();
        on.city(place.name, place);
      } catch (problem) {
        ui.say(`Could not find your city: ${problem instanceof Error ? problem.message : 'something went wrong'}`);
      } finally {
        ui.setLocating(false);
      }
    },
    city(name, place = null) {
      view.city = name.trim().slice(0, 80);
      view.place = view.city ? place : null;
      sky = undefined;
      applyAir();
      if (view.weather === 'live' && view.city) void lookUp();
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
    guide() {
      if (ui.guide.open) ui.guide.hide();
      else ui.guide.show(JSON.parse(game.guideJson()), view.region, JSON.parse(game.recapJson(today())));
    },
    saveImage: host.saveImage,
    sound() {
      view.sound = !view.sound;
      sound.set(view.sound);
      ui.setSound(view.sound);
      host.saveView(view);
    },
  };
  const ui = buildUi(root, regions, on);
  // Sound left on last time starts again at the first click or key press: a browser lets a page
  // make sound only once the player has touched it.
  sound.on = view.sound;
  ui.setSound(view.sound);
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
  let shownWeather = 'breeze';
  let shownFalling = '';
  let skyFailedAt = 0;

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

  /**
   * What to show now: the player's choices, or the real sky over their city when the weather is
   * "live" and it has been looked up.
   */
  function currentAir() {
    const real = view.weather === 'live' && sky ? sky : undefined;
    /** @type {{ weather: string, time: string, windDir: number } | undefined} */
    const live = real && JSON.parse(liveSky(real.code, real.windKmh, real.windFrom, minutesNow(real), real.sunrise, real.sunset, sunIsUp(real)));
    return {
      weather: live ? live.weather : view.weather === 'live' ? 'breeze' : view.weather,
      time: view.time !== 'auto' ? view.time : live ? live.time : timeNow(),
      windDir: live ? live.windDir : view.windDir,
    };
  }

  /** Applies the weather, the time of day and the wind direction to the field and the colours. */
  function applyAir() {
    const now = currentAir();
    shownTime = now.time;
    shownWeather = now.weather;
    pal = palette(region(), now.time, now.weather);
    meadow?.setWeather(now.weather);
    meadow?.setTime(now.time);
    meadow?.setWindDir(now.windDir);
    const falling = `${now.weather} ${width} ${height}`;
    if (falling !== shownFalling) air.setWeather(now.weather, width, height);
    shownFalling = falling;
    ui.setAir({ weather: view.weather, time: view.time, windDir: now.windDir, city: view.city, live: view.weather === 'live' });
    host.saveView(view);
  }

  /** Fetches the real sky over the player's city, and shows it if the weather is still "live". */
  async function lookUp() {
    if (askingSky || !view.city) return;
    askingSky = true;
    const city = view.city;
    try {
      const found = await fetchSky(city, view.place);
      if (city !== view.city) return;
      sky = found;
      if (view.weather !== 'live') return;
      applyAir();
      ui.say(describe(found));
    } catch (problem) {
      if (city !== view.city) return;
      skyFailedAt = Date.now();
      if (view.weather === 'live') ui.say(`Live weather: ${problem instanceof Error ? problem.message : problem}`);
    } finally {
      askingSky = false;
      // The city was changed while this was on its way: look the new one up.
      if (city !== view.city && view.weather === 'live') void lookUp();
    }
  }

  /** @param {import('./sky.js').Sky} found */
  function describe(found) {
    return `${found.place}: ${currentAir().weather}, ${Math.round(found.tempC)}°C`;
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
    sound.wake();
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
    sound.wake();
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
    else if (key === 'g') on.guide();
    else if (key === 'm') on.sound();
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
  let reported = false;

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

    const [brushed, cut, watered, pets, startled, level, breath, news] = meadow.step(dt, game);
    if (brushed || cut || watered || pets || startled || breath || news) dirty = true;
    if (brushed && pointer.inside) air.stir(pointer.x, pointer.y, brushed);
    if (startled) ui.say(`You startled the ${region().resident}. Slower next time`);
    else if (pets) ui.say(`The ${region().resident} likes that`);
    if (level) ui.setTool(view.tool, game.waterUnlocked());
    sound.air(shownWeather, meadow.wind());
    sound.brush(pointer.inside ? brushed : 0);
    if (cut) sound.snip();
    if (watered) sound.drip();
    if (pets) sound.purr();
    // A minute in the grass while Claude is at its limit is the break the limit is good for.
    let paid = false;
    if (limit && pointer.inside) {
      breakSecs += dt;
      if (breakSecs >= BREAK_SECS) {
        paid = Date.now() / 1000 - limit < LIMIT_WINDOW_SECS && game.takeBreak(limit);
        if (paid) dirty = true;
        limit = 0;
      }
    }
    if (news || paid) {
      /** @type {string[]} */
      const lines = JSON.parse(game.takeNews());
      for (const line of lines) ui.say(line);
      if (lines.length) sound.chime();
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
    if (!reported) {
      reported = true;
      host.report({ type: 'started', renderer: renderer.kind, blades: blades.length / 8, level: game.level() });
    }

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
      if (currentAir().time !== shownTime) applyAir();
      // Real weather is looked up again every quarter of an hour, and only while the meadow is in view.
      const lookedAt = Math.max(sky?.at ?? 0, skyFailedAt);
      if (view.weather === 'live' && view.city && !document.hidden && Date.now() - lookedAt > REFRESH_MS) void lookUp();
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
        calm: game.calm(),
        breaths: game.breaths(),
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
