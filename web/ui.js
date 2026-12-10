// @ts-check
// The page around the meadow: the canvases, the bar of controls and the small readouts.

import { buildGuide } from './guide.js';
import { TIMES, WEATHERS } from './look.js';

/** @typedef {import('./look.js').Region} Region */

/**
 * @typedef {object} Handlers
 * @property {(slug: string) => void} region
 * @property {(slug: string) => void} weather
 * @property {(slug: string) => void} time   A time of day, or 'auto' to follow the clock.
 * @property {(slug: string) => void} tool
 * @property {() => void} wind               Turn the wind around.
 * @property {() => void} guide              Open or close the field guide.
 * @property {() => void} sound              Turn sound on or off.
 * @property {() => void} locate             Guess the city from the player's IP address.
 * @property {(name: string, dataUrl: string) => Promise<string> | string} saveImage
 *   Save a picture (the recap card), and say in a few words what happened.
 * @property {(name: string, place?: import('./sky.js').Place | null) => void} city
 *   The city whose real weather "live" shows, with the place picked from the suggestions if one was.
 * @property {(text: string) => Promise<import('./sky.js').Place[]>} places  Suggestions for a typed city.
 */

const TOOLS = /** @type {const} */ ([
  ['hand', 'Hand', 'Brush the grass, press it flat, stroke the animal (1)'],
  ['shears', 'Shears', 'Hold to cut. Animals keep their distance (2)'],
  ['water', 'Water', 'Hold to water: cut grass grows back sooner (3)'],
]);

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {string} className @param {string} [text]
 * @returns {HTMLElementTagNameMap[K]}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** @param {string} word */
const title = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * @param {string} label @param {readonly (readonly [string, string])[]} options
 * @param {(value: string) => void} onChange
 */
function picker(label, options, onChange) {
  const select = el('select', 'tg-select');
  select.setAttribute('aria-label', label);
  select.title = label;
  for (const [value, text] of options) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  select.addEventListener('change', () => onChange(select.value));
  return select;
}

/**
 * Turns the city box into a combo box: as the player types, matching places are listed above it.
 * Arrow keys move through the list, Enter or a click picks one, Escape closes it. Enter with nothing
 * highlighted takes the first match.
 * @param {HTMLInputElement} city @param {Handlers} on
 * @returns {HTMLUListElement} The list, to put next to the box.
 */
function suggest(city, on) {
  const list = el('ul', 'tg-places');
  list.id = 'tg-places';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Matching places');
  list.hidden = true;
  city.setAttribute('role', 'combobox');
  city.setAttribute('aria-autocomplete', 'list');
  city.setAttribute('aria-controls', list.id);
  city.setAttribute('aria-expanded', 'false');

  /** @type {import('./sky.js').Place[]} */
  let found = [];
  let active = -1;
  let asked = 0;
  let timer = 0;

  const close = () => {
    clearTimeout(timer);
    asked++;
    found = [];
    active = -1;
    list.hidden = true;
    list.textContent = '';
    city.setAttribute('aria-expanded', 'false');
    city.removeAttribute('aria-activedescendant');
  };
  /** @param {number} index */
  const highlight = (index) => {
    active = index;
    [...list.children].forEach((row, at) => row.setAttribute('aria-selected', String(at === index)));
    if (index >= 0) city.setAttribute('aria-activedescendant', `tg-place-${index}`);
    else city.removeAttribute('aria-activedescendant');
  };
  /** @param {import('./sky.js').Place} place */
  const pick = (place) => {
    city.value = place.label;
    close();
    on.city(place.label, place);
  };
  /** @param {string} note  Shown instead of places: nothing matched, or the service is down. */
  const show = (note = '') => {
    list.textContent = '';
    found.forEach((place, index) => {
      const row = el('li', 'tg-option', place.label);
      row.id = `tg-place-${index}`;
      row.setAttribute('role', 'option');
      // Keep the cursor in the box: a click must not blur it before it lands.
      row.addEventListener('pointerdown', (event) => event.preventDefault());
      row.addEventListener('click', () => pick(place));
      list.append(row);
    });
    if (note) {
      const row = el('li', 'tg-option tg-option-note', note);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-disabled', 'true');
      list.append(row);
    }
    list.hidden = false;
    city.setAttribute('aria-expanded', 'true');
    highlight(-1);
  };

  city.addEventListener('input', () => {
    clearTimeout(timer);
    const text = city.value.trim();
    if (text.length < 2) {
      close();
      return;
    }
    const mine = ++asked;
    // Wait for a pause in the typing, so each keystroke is not a request.
    timer = window.setTimeout(async () => {
      try {
        const places = await on.places(text);
        if (mine !== asked) return;
        found = places;
        show(places.length ? '' : 'No places found');
      } catch (problem) {
        if (mine !== asked) return;
        found = [];
        show(problem instanceof Error ? `Suggestions are not available: ${problem.message}` : 'Suggestions are not available');
      }
    }, 250);
  });
  city.addEventListener('keydown', (event) => {
    // Typing a city must not pick tools or change the region.
    event.stopPropagation();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!found.length) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      highlight(active < 0 && step < 0 ? found.length - 1 : (active + step + found.length) % found.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const place = found[active] ?? found[0];
      if (place) {
        pick(place);
      } else {
        // Faster than the suggestions: take the best match for what was typed.
        close();
        on.city(city.value);
      }
    } else if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      close();
    }
  });
  city.addEventListener('blur', close);
  return list;
}

/**
 * Builds the page inside `root`.
 * @param {HTMLElement} root @param {Region[]} regions @param {Handlers} on
 */
export function buildUi(root, regions, on) {
  root.textContent = '';
  root.classList.add('tg-root');

  const stage = el('div', 'tg-stage');
  stage.tabIndex = 0;
  stage.setAttribute('role', 'application');
  stage.setAttribute('aria-label', 'A meadow. Move the pointer through the grass to brush it.');
  let scene = el('canvas', 'tg-scene');
  const air = el('canvas', 'tg-air');
  const place = el('div', 'tg-place');
  const placeName = el('strong', '', '');
  const placeCoord = el('span', '', '');
  place.append(placeName, placeCoord);
  const perf = el('div', 'tg-perf');
  const toast = el('div', 'tg-toast');
  toast.setAttribute('role', 'status');
  stage.append(scene, air, place, perf, toast);

  const bar = el('div', 'tg-bar');
  const tools = el('div', 'tg-tools');
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Tool');
  /** @type {Record<string, HTMLButtonElement>} */
  const toolButtons = {};
  for (const [slug, label, hint] of TOOLS) {
    const button = el('button', 'tg-tool', label);
    button.type = 'button';
    button.title = hint;
    button.addEventListener('click', () => on.tool(slug));
    toolButtons[slug] = button;
    tools.append(button);
  }

  const region = picker('Region', regions.map((r) => /** @type {const} */ ([r.slug, r.label])), on.region);
  const weather = picker(
    'Weather',
    [...WEATHERS.map((w) => /** @type {const} */ ([w, title(w)])), /** @type {const} */ (['live', 'Live weather'])],
    on.weather,
  );
  const city = el('input', 'tg-city');
  city.type = 'text';
  city.placeholder = 'City';
  city.maxLength = 80;
  city.autocomplete = 'off';
  city.spellcheck = false;
  city.setAttribute('aria-label', 'City for live weather');
  city.title = 'The city whose real weather the meadow shows. Weather data by Open-Meteo.com';
  const cityBox = el('span', 'tg-city-box');
  cityBox.hidden = true;
  const places = suggest(city, on);
  const locate = el('button', 'tg-tool', 'Find me');
  locate.type = 'button';
  locate.title = 'Guess your city from your IP address. This asks geojs.io once, only when you press it';
  locate.addEventListener('click', on.locate);
  cityBox.append(city, places, locate);
  const time = picker(
    'Time of day',
    [/** @type {const} */ (['auto', 'Time: now']), ...TIMES.map((t) => /** @type {const} */ ([t, title(t)]))],
    on.time,
  );
  const wind = el('button', 'tg-tool', 'Wind →');
  wind.type = 'button';
  wind.title = 'Turn the wind around (D)';
  wind.addEventListener('click', on.wind);

  const guideButton = el('button', 'tg-tool', 'Guide');
  guideButton.type = 'button';
  guideButton.title = 'Field guide: your week, quests, regions and badges (G)';
  guideButton.addEventListener('click', on.guide);
  const guide = buildGuide(stage, on.region, on.saveImage);
  const soundButton = el('button', 'tg-tool', 'Sound: off');
  soundButton.type = 'button';
  soundButton.title = 'Wind, rain and the rustle of the grass (M)';
  soundButton.setAttribute('aria-pressed', 'false');
  soundButton.addEventListener('click', on.sound);

  const stats = el('div', 'tg-stats');
  const level = el('span', 'tg-level', 'Lv 1');
  const meter = el('span', 'tg-meter');
  const fill = el('span', 'tg-meter-fill');
  meter.append(fill);
  meter.setAttribute('role', 'progressbar');
  meter.setAttribute('aria-label', 'Progress to the next level');
  const calm = el('span', 'tg-meter tg-calm');
  const calmFill = el('span', 'tg-meter-fill');
  calm.append(calmFill);
  calm.setAttribute('role', 'progressbar');
  calm.setAttribute('aria-label', 'Calm');
  const calmLabel = el('span', 'tg-calm-label', 'Calm');
  const streak = el('span', 'tg-streak');
  const friend = el('span', 'tg-friend');
  stats.append(level, meter, calmLabel, calm, streak, friend);

  bar.append(tools, region, weather, cityBox, time, wind, guideButton, soundButton, stats);
  root.append(stage, bar);

  let toastTimer = 0;
  let toastSince = 0;
  /** @type {string[]} */
  const waiting = [];
  /** Shows the next waiting message, once the one on screen has had time to be read. */
  const nextToast = () => {
    const text = waiting.shift();
    if (text === undefined) {
      toast.classList.remove('tg-toast-on');
      return;
    }
    toast.textContent = text;
    toast.classList.add('tg-toast-on');
    toastSince = performance.now();
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(nextToast, waiting.length ? 1800 : 3200);
  };
  return {
    guide,
    stage,
    air,
    /** The canvas the meadow is drawn on. */
    get scene() {
      return scene;
    },
    /** Replaces the scene canvas: a canvas cannot change from GPU to software drawing, or back. */
    freshScene() {
      const next = el('canvas', 'tg-scene');
      scene.replaceWith(next);
      scene = next;
      return next;
    },
    /** @param {Region} info */
    setPlace(info) {
      placeName.textContent = info.label;
      placeCoord.textContent = info.coord;
      region.value = info.slug;
    },
    /**
     * @param {{ weather: string, time: string, windDir: number, city: string, live: boolean }} now
     *   `weather` may be 'live' and `time` may be 'auto'; `live` says the real sky sets the wind.
     */
    setAir(now) {
      weather.value = now.weather;
      time.value = now.time;
      wind.textContent = now.windDir > 0 ? 'Wind →' : '← Wind';
      wind.disabled = now.live;
      cityBox.hidden = !now.live;
      if (document.activeElement !== city) city.value = now.city;
    },
    /** Shows the city box and puts the cursor in it. */
    askCity() {
      cityBox.hidden = false;
      city.focus();
      this.say('Type a city for live weather');
    },
    /** @param {string} tool @param {boolean} waterUnlocked */
    setTool(tool, waterUnlocked) {
      for (const [slug, button] of Object.entries(toolButtons)) {
        button.setAttribute('aria-pressed', String(slug === tool));
      }
      toolButtons.water.disabled = !waterUnlocked;
      toolButtons.water.title = waterUnlocked ? TOOLS[2][2] : 'The watering can unlocks at level 2';
      stage.dataset.tool = tool;
    },
    /**
     * @param {{ level: number, have: number, need: number, streak: number, resident: string, trust: string, mood: string, calm: number, breaths: number }} s
     */
    setStats(s) {
      level.textContent = `Lv ${s.level}`;
      const done = Math.round((s.have / Math.max(1, s.need)) * 100);
      fill.style.width = `${done}%`;
      meter.setAttribute('aria-valuenow', String(done));
      meter.title = `${s.have} of ${s.need} to level ${s.level + 1}`;
      streak.textContent = s.streak === 1 ? '1 day' : `${s.streak} days`;
      streak.title = 'Days in a row you have touched grass';
      friend.textContent = `${title(s.resident)}: ${s.mood}, ${s.trust}`;
      const full = Math.round(Math.min(1, Math.max(0, s.calm)) * 100);
      calmFill.style.width = `${full}%`;
      calm.setAttribute('aria-valuenow', String(full));
      const breaths = s.breaths === 1 ? '1 deep breath' : `${s.breaths} deep breaths`;
      calm.title = calmLabel.title = `Move slowly through the grass to fill it. ${breaths} so far`;
    },
    /** @param {boolean} on */
    setSound(on) {
      soundButton.textContent = on ? 'Sound: on' : 'Sound: off';
      soundButton.setAttribute('aria-pressed', String(on));
    },
    /** Shows that the city is being looked up, so the button is not pressed twice. @param {boolean} busy */
    setLocating(busy) {
      locate.disabled = busy;
      locate.textContent = busy ? 'Finding…' : 'Find me';
    },
    /** @param {string} text  Empty hides the readout. */
    setPerf(text) {
      perf.textContent = text;
      perf.hidden = !text;
    },
    /** Shows a short message over the meadow for a few seconds. @param {string} text */
    say(text) {
      const showing = toast.classList.contains('tg-toast-on');
      // The same thing said again (every stroke of the animal says it likes that) is not news.
      if (text === waiting[waiting.length - 1] || (showing && !waiting.length && text === toast.textContent)) return;
      waiting.push(text);
      if (waiting.length > 4) waiting.shift();
      // What is on screen gets a moment to be read before the next message replaces it.
      const wait = showing ? Math.max(0, 1500 - (performance.now() - toastSince)) : 0;
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(nextToast, wait);
    },
  };
}
