// @ts-check
// The field guide: a panel over the meadow that lists every region (the ones not yet visited as
// question marks), how each resident feels about you, the badges, and the totals.

/**
 * @typedef {object} GuideData  What the core's `guideJson()` returns.
 * @property {{ slug: string, label: string, coord: string, resident: string, stamp: string, visited: boolean, stamped: boolean, trust: string, trustValue: number }[]} regions
 * @property {{ slug: string, label: string, how: string, earned: boolean }[]} badges
 * @property {number} level
 * @property {number} streak
 * @property {number} bestStreak
 * @property {number} brushed
 * @property {number} cut
 * @property {number} watered
 * @property {number} pets
 * @property {number} breaths
 */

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

/** @param {number} n @param {string} one @param {string} many */
const count = (n, one, many) => `${Math.round(n).toLocaleString('en-US')} ${n === 1 ? one : many}`;
/** @param {string} word */
const title = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * Adds the (hidden) field guide to the stage.
 * @param {HTMLElement} stage
 * @param {(slug: string) => void} travel  Called when a region is chosen.
 */
export function buildGuide(stage, travel) {
  const panel = el('div', 'tg-guide');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Field guide');
  panel.hidden = true;

  const head = el('div', 'tg-guide-head');
  const heading = el('h2', 'tg-guide-title', 'Field guide');
  const close = el('button', 'tg-tool', 'Close');
  close.type = 'button';
  close.title = 'Close the field guide (Esc)';
  head.append(heading, close);
  const totals = el('p', 'tg-guide-totals');
  const regions = el('div', 'tg-guide-regions');
  const badgeHeading = el('h3', 'tg-guide-sub', 'Badges');
  const badges = el('ul', 'tg-guide-badges');
  panel.append(head, totals, el('h3', 'tg-guide-sub', 'Regions'), regions, badgeHeading, badges);
  stage.append(panel);

  const hide = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    stage.focus({ preventScroll: true });
  };
  close.addEventListener('click', hide);
  panel.addEventListener('keydown', (event) => {
    // Keys pressed in the guide must not pick tools or change the weather underneath it.
    event.stopPropagation();
    if (event.key === 'Escape' || event.key.toLowerCase() === 'g') {
      event.preventDefault();
      hide();
    }
  });

  return {
    get open() {
      return !panel.hidden;
    },
    hide,
    /**
     * Fills the guide in and shows it.
     * @param {GuideData} data @param {string} here  The slug of the region the player is in.
     */
    show(data, here) {
      totals.textContent = [
        `Level ${data.level}`,
        `${count(data.streak, 'day', 'days')} in a row (best ${data.bestStreak})`,
        `${count(data.brushed, 'blade', 'blades')} brushed`,
        count(data.breaths, 'deep breath', 'deep breaths'),
        count(data.pets, 'stroke', 'strokes'),
      ].join(' · ');

      const seen = data.regions.filter((region) => region.visited).length;
      regions.textContent = '';
      regions.setAttribute('aria-label', `${seen} of ${data.regions.length} regions visited`);
      for (const region of data.regions) {
        const card = el('button', 'tg-guide-region');
        card.type = 'button';
        if (region.slug === here) card.setAttribute('aria-current', 'true');
        if (region.visited) {
          card.append(el('strong', '', region.label), el('span', 'tg-guide-coord', region.coord));
          card.append(el('span', '', `${title(region.resident)}: ${region.trust}`));
          const meter = el('span', 'tg-meter');
          const fill = el('span', 'tg-meter-fill');
          fill.style.width = `${Math.round(Math.min(1, Math.max(0, region.trustValue)) * 100)}%`;
          meter.append(fill);
          meter.title = `How much the ${region.resident} trusts you`;
          card.append(meter);
          card.title = region.slug === here ? 'You are here' : `Go to ${region.label}`;
        } else {
          card.classList.add('tg-guide-unknown');
          card.append(el('strong', '', '?'), el('span', '', 'Not visited yet'));
          card.title = 'Go and find out what lives here';
        }
        card.addEventListener('click', () => {
          hide();
          travel(region.slug);
        });
        regions.append(card);
      }

      const earned = data.badges.filter((badge) => badge.earned).length;
      badgeHeading.textContent = `Badges · ${earned} of ${data.badges.length}`;
      badges.textContent = '';
      for (const badge of data.badges) {
        const row = el('li', badge.earned ? 'tg-guide-badge tg-guide-earned' : 'tg-guide-badge');
        row.append(el('strong', '', badge.label), el('span', '', badge.earned ? 'Earned' : badge.how));
        badges.append(row);
      }

      panel.hidden = false;
      panel.scrollTop = 0;
      close.focus({ preventScroll: true });
    },
  };
}
