// @ts-check
// The week's recap: a card drawn on a canvas, so that it can be copied or saved as a picture and
// shared. It lives at the top of the field guide.

/**
 * @typedef {object} RecapCard  What the core's `recapJson()` returns.
 * @property {string} ending    The date of the last day covered, like "10 December 2026".
 * @property {string} headline
 * @property {string} standing
 * @property {string[]} weekdays  Oldest first; the last is today.
 * @property {number[]} byDay     Blades brushed on each day.
 * @property {boolean[]} been     Whether the player was in the meadow on each day.
 * @property {{ count: string, label: string }[]} facts
 * @property {string[]} earned
 */

/** The card's size in pixels: the shape link previews and chat apps show whole. */
const WIDTH = 1200;
const HEIGHT = 630;
const EDGE = 56;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = '#f3f7ee';
const SOFT = 'rgba(243, 247, 238, 0.66)';
const GREEN = '#9fd67a';
const GOLD = '#f2c94c';
/** Facts shown: two columns of three. */
const MOST_FACTS = 6;

/**
 * Text cut short with an ellipsis if it is wider than `room`.
 * @param {CanvasRenderingContext2D} ctx @param {string} text @param {number} room
 */
function fitted(ctx, text, room) {
  if (ctx.measureText(text).width <= room) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > room) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * A strip of grass along the bottom. The blades are placed by arithmetic, not chance, so the same
 * card is the same picture every time.
 * @param {CanvasRenderingContext2D} ctx
 */
function grass(ctx) {
  const shades = ['#2f6b3a', '#3f8a45', '#57a851', '#7cc465'];
  for (let i = 0; i < 260; i++) {
    const x = (i * 4.63 + ((i * 37) % 11)) % WIDTH;
    const tall = 22 + ((i * 53) % 38);
    const lean = (((i * 29) % 21) - 10) * 0.9;
    ctx.strokeStyle = shades[i % shades.length];
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, HEIGHT);
    ctx.quadraticCurveTo(x + lean * 0.3, HEIGHT - tall * 0.6, x + lean, HEIGHT - tall);
    ctx.stroke();
  }
}

/**
 * Draws the card.
 * @param {HTMLCanvasElement} canvas @param {RecapCard} card
 */
export function drawRecap(canvas, card) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#173a2a');
  sky.addColorStop(1, '#0d2017');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  grass(ctx);

  ctx.textBaseline = 'alphabetic';
  ctx.lineCap = 'round';
  ctx.fillStyle = GREEN;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('TOUCH GRASS', EDGE, 78);
  ctx.fillStyle = SOFT;
  ctx.textAlign = 'right';
  ctx.fillText(`Week to ${card.ending}`, WIDTH - EDGE, 78);
  ctx.textAlign = 'left';

  ctx.fillStyle = INK;
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(fitted(ctx, card.headline, WIDTH - 2 * EDGE), EDGE, 152);
  ctx.fillStyle = SOFT;
  ctx.font = `400 28px ${FONT}`;
  ctx.fillText(fitted(ctx, card.standing, WIDTH - 2 * EDGE), EDGE, 194);

  // The week as seven bars: what was brushed each day, against the busiest.
  const most = Math.max(1, ...card.byDay);
  const [barWidth, step, floor, tallest] = [44, 68, 450, 190];
  card.weekdays.forEach((weekday, slot) => {
    const x = EDGE + slot * step;
    if (card.been[slot]) {
      // A day in the meadow always shows, even with nothing brushed.
      const tall = Math.max(8, (card.byDay[slot] / most) * tallest);
      ctx.fillStyle = GREEN;
      ctx.beginPath();
      ctx.roundRect(x, floor - tall, barWidth, tall, 8);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(243, 247, 238, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + barWidth / 2, floor - 8, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = slot === card.weekdays.length - 1 ? INK : SOFT;
    ctx.font = `500 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(weekday, x + barWidth / 2, floor + 34);
    ctx.textAlign = 'left';
  });

  // What was done, two to a row, and what was earned under it.
  // Three rows of facts and two lines of what was earned have to clear the grass.
  const [left, column, top, row] = [600, 280, 270, 72];
  card.facts.slice(0, MOST_FACTS).forEach((fact, index) => {
    const x = left + (index % 2) * column;
    const y = top + Math.floor(index / 2) * row;
    ctx.fillStyle = INK;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(fitted(ctx, fact.count, column - 20), x, y);
    ctx.fillStyle = SOFT;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText(fitted(ctx, fact.label, column - 20), x, y + 28);
  });
  if (card.facts.length === 0) {
    ctx.fillStyle = SOFT;
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText('The meadow is still there.', left, top);
  }
  ctx.fillStyle = GOLD;
  ctx.font = `600 22px ${FONT}`;
  const rows = Math.ceil(Math.min(card.facts.length, MOST_FACTS) / 2);
  card.earned.slice(0, 2).forEach((line, index) => {
    ctx.fillText(fitted(ctx, line, WIDTH - EDGE - left), left, top + Math.max(1, rows) * row + 2 + index * 32);
  });
}

/**
 * The card in words, for anyone who cannot see the picture.
 * @param {RecapCard} card
 */
export function recapText(card) {
  return [
    `Touch Grass, the week to ${card.ending}. ${card.headline}. ${card.standing}.`,
    card.facts.map((fact) => `${fact.count} ${fact.label}`).join(', '),
    card.earned.join('. '),
  ]
    .filter(Boolean)
    .map((part) => (part.endsWith('.') ? part : `${part}.`))
    .join(' ');
}

/**
 * @param {keyof HTMLElementTagNameMap} tag @param {string} className @param {string} [text]
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * The recap as a section of the field guide: the card, and buttons to copy or save it.
 * @param {(name: string, dataUrl: string) => Promise<string> | string} save
 *   Saves a picture and says in a few words what happened.
 */
export function buildRecap(save) {
  const section = el('section', 'tg-recap');
  const canvas = /** @type {HTMLCanvasElement} */ (el('canvas', 'tg-recap-card'));
  canvas.setAttribute('role', 'img');
  const row = el('div', 'tg-recap-row');
  const copy = /** @type {HTMLButtonElement} */ (el('button', 'tg-tool', 'Copy image'));
  copy.type = 'button';
  copy.title = 'Copy the card as a picture, to paste into a chat';
  const keep = /** @type {HTMLButtonElement} */ (el('button', 'tg-tool', 'Save image'));
  keep.type = 'button';
  keep.title = 'Save the card as a PNG file';
  const said = el('span', 'tg-recap-said');
  said.setAttribute('role', 'status');
  row.append(copy, keep, said);
  section.append(canvas, row);

  let ending = '';
  const name = () => `touch-grass-week-to-${ending.toLowerCase().replaceAll(' ', '-') || 'today'}.png`;
  const keepIt = async () => {
    try {
      said.textContent = await save(name(), canvas.toDataURL('image/png'));
    } catch (error) {
      said.textContent = `Could not save the picture: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  copy.addEventListener('click', async () => {
    try {
      /** @type {Blob | null} */
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || typeof ClipboardItem !== 'function') throw new Error('no picture clipboard here');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      said.textContent = 'Copied. Paste it anywhere.';
    } catch {
      // Some hosts keep pages away from the clipboard. A file is the next best thing.
      said.textContent = 'This window cannot copy pictures. Saving it instead…';
      await keepIt();
    }
  });
  keep.addEventListener('click', keepIt);

  return {
    node: section,
    /** @param {RecapCard} card */
    show(card) {
      ending = card.ending;
      said.textContent = '';
      drawRecap(canvas, card);
      canvas.setAttribute('aria-label', recapText(card));
    },
  };
}
