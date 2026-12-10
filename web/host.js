// @ts-check
// Whoever is hosting the page: a VS Code webview, or a plain browser tab. The host supplies the
// settings and keeps the saved progress; the page asks for both through this one module.

/**
 * @typedef {object} Settings
 * @property {number} frameRate   Frames a second to aim for; 0 means as fast as the display.
 * @property {'auto' | 'gpu' | 'software'} renderer
 * @property {string} region      A region slug, or '' to reopen the last one.
 * @property {boolean} showStats  Show the renderer and frame-rate readout.
 * @property {string} city        The city whose real weather "live" shows, or ''.
 */

/**
 * @typedef {object} View  What the player last chose, restored when the view reopens.
 * @property {string} [region]
 * @property {string} [weather]
 * @property {string} [time]
 * @property {string} [tool]
 * @property {string} [city]
 * @property {import('./sky.js').Place | null} [place]
 * @property {boolean} [sound]
 */

/** @type {{ postMessage(message: unknown): void, getState(): unknown, setState(state: unknown): void } | null} */
// @ts-ignore: provided by VS Code inside a webview, absent in a browser.
const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;

const PROGRESS_KEY = 'touch-grass-progress';
const VIEW_KEY = 'touch-grass-view';

/** @type {Settings} */
const DEFAULTS = { frameRate: 60, renderer: 'auto', region: '', showStats: !vscode, city: '' };

/** @param {unknown} raw @returns {Settings} */
export function readSettings(raw) {
  const given = /** @type {Record<string, unknown>} */ (raw && typeof raw === 'object' ? raw : {});
  const rate = Number(given.frameRate);
  const renderer = given.renderer;
  return {
    frameRate: Number.isFinite(rate) && rate >= 0 ? Math.min(rate, 240) : DEFAULTS.frameRate,
    renderer: renderer === 'gpu' || renderer === 'software' ? renderer : 'auto',
    region: typeof given.region === 'string' ? given.region : '',
    showStats: typeof given.showStats === 'boolean' ? given.showStats : DEFAULTS.showStats,
    city: typeof given.city === 'string' ? given.city.trim().slice(0, 80) : '',
  };
}

/** Settings from the page address, for trying things in a browser: `?frameRate=30&renderer=software`. */
function settingsFromAddress() {
  const query = new URLSearchParams(location.search);
  /** @type {Record<string, unknown>} */
  const raw = {};
  for (const [key, value] of query) raw[key] = value === 'true' ? true : value === 'false' ? false : value;
  return readSettings(raw);
}

/** When a Claude limit was reached, in seconds since 1970, or 0 if none is running. */
const readLimit = (/** @type {unknown} */ raw) => {
  const limit = Number(raw);
  return Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
};

/**
 * @typedef {object} Listener  What the host may say after the start.
 * @property {(settings: Settings) => void} settings  The settings changed.
 * @property {(json: string, reply: boolean) => void} merge  Another host saved this progress: fold
 *   it in. With `reply`, save straight afterwards, because the host is waiting to write the result.
 * @property {(limit: number) => void} limit  A Claude limit was reached then (0: none is running).
 */

/**
 * Asks the host for the saved progress and the settings.
 * @param {Listener} on
 * @returns {Promise<{ progress: string, settings: Settings, limit: number }>}
 */
export function connect(on) {
  if (!vscode) {
    let progress = '';
    try {
      progress = localStorage.getItem(PROGRESS_KEY) ?? '';
    } catch {
      // Storage can be blocked; the meadow still works, it just starts afresh each time.
    }
    // Another tab of the same page is another host: fold in what it saves.
    window.addEventListener('storage', (event) => {
      if (event.key === PROGRESS_KEY && event.newValue) on.merge(event.newValue, false);
    });
    return Promise.resolve({
      progress,
      settings: settingsFromAddress(),
      limit: readLimit(new URLSearchParams(location.search).get('limit')),
    });
  }
  return new Promise((resolve) => {
    window.addEventListener('message', (event) => {
      const message = event.data;
      if (message?.type === 'init') {
        resolve({
          progress: typeof message.progress === 'string' ? message.progress : '',
          settings: readSettings(message.settings),
          limit: readLimit(message.limit),
        });
      } else if (message?.type === 'settings') {
        on.settings(readSettings(message.settings));
      } else if (message?.type === 'merge' && typeof message.json === 'string') {
        on.merge(message.json, message.reply === true);
      } else if (message?.type === 'limit') {
        on.limit(readLimit(message.limit));
      }
    });
    vscode.postMessage({ type: 'ready' });
  });
}

/**
 * @param {string} json  The progress to keep.
 * @param {{ level: number, streak: number, brushed: number }} summary  For the host to show.
 */
export function saveProgress(json, summary) {
  if (vscode) {
    vscode.postMessage({ type: 'progress', json, summary });
    return;
  }
  try {
    localStorage.setItem(PROGRESS_KEY, json);
  } catch {
    // See connect().
  }
}

/**
 * Saves a picture. A browser downloads it; inside a host the page cannot, so the host is asked to
 * and offers a place to save it.
 * @param {string} name  The file name to suggest.
 * @param {string} dataUrl  The picture as a PNG data URL.
 * @returns {string}  What happened, in a few words.
 */
export function saveImage(name, dataUrl) {
  if (vscode) {
    vscode.postMessage({ type: 'image', name, data: dataUrl.slice(dataUrl.indexOf(',') + 1) });
    return 'Choose where to save it.';
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = name;
  link.click();
  return 'Saved to your downloads.';
}

/**
 * Tells the host how starting went, so it can say so if the meadow could not start. A browser tab
 * has nobody to tell.
 * @param {{ type: 'started', renderer: string, blades: number, level: number } | { type: 'failed', message: string }} news
 */
export function report(news) {
  vscode?.postMessage(news);
}

/** @returns {View} */
export function loadView() {
  try {
    const raw = vscode ? vscode.getState() : JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null');
    return raw && typeof raw === 'object' ? /** @type {View} */ (raw) : {};
  } catch {
    return {};
  }
}

/** @param {View} view */
export function saveView(view) {
  try {
    if (vscode) vscode.setState(view);
    else localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    // See connect().
  }
}
