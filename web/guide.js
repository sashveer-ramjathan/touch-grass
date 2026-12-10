// @ts-check
// The field guide: a panel over the meadow with today's quests, the quests and the stamp of the
// region you are in, every region (the ones not yet visited as question marks) with how its resident
// feels about you, the badges, and the totals. The week's recap card is at the top.

import { buildRecap } from './recap.js';

/**
 * @typedef {{ label: string, have: number, need: number, done: boolean }} Quest
 * @typedef {{ slug: string, label: string, coord: string, resident: string, stamp: string, visited: boolean, stamped: boolean, trust: string, trustValue: number, stampHow: string, stampHave: number, stampNeed: number, mastered: boolean, quests: Quest[] }} GuideRegion
 */

/**
 * @typedef {object} GuideData  What the core's `guideJson()` returns.
 * @property {GuideRegion[]} regions
 * @property {Quest[]} daily
 * @property {number} breaks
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

/** @param {number} have @param {number} need */
function meterFor(have, need) {
  const meter = el('span', 'tg-meter');
  const fill = el('span', 'tg-meter-fill');
  fill.style.width = `${Math.round(Math.min(1, Math.max(0, have / Math.max(1, need))) * 100)}%`;
  meter.append(fill);
  return meter;
}

/** @param {Quest} quest */
function questRow(quest) {
  const row = el('li', quest.done ? 'tg-guide-quest tg-guide-earned' : 'tg-guide-quest');
  const progress = quest.done ? 'Done' : `${Math.round(quest.have).toLocaleString('en-US')} of ${Math.round(quest.need).toLocaleString('en-US')}`;
  row.append(el('strong', '', quest.label), meterFor(quest.have, quest.need), el('span', 'tg-guide-count', progress));
  return row;
}

/**
 * Adds the (hidden) field guide to the stage.
 * @param {HTMLElement} stage
 * @param {(slug: string) => void} travel  Called when a region is chosen.
 * @param {(name: string, dataUrl: string) => Promise<string> | string} save  Saves the recap card as a picture.
 */
export function buildGuide(stage, travel, save) {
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
  const recap = buildRecap(save);
  const today = el('ul', 'tg-guide-quests');
  const hereHeading = el('h3', 'tg-guide-sub', 'Here');
  const hereStamp = el('p', 'tg-guide-stamp-how');
  const hereQuests = el('ul', 'tg-guide-quests');
  const regionHeading = el('h3', 'tg-guide-sub', 'Regions');
  const regions = el('div', 'tg-guide-regions');
  const badgeHeading = el('h3', 'tg-guide-sub', 'Badges');
  const badges = el('ul', 'tg-guide-badges');
  panel.append(
    head,
    totals,
    el('h3', 'tg-guide-sub', 'This week'),
    recap.node,
    el('h3', 'tg-guide-sub', 'Today'),
    today,
    hereHeading,
    hereStamp,
    hereQuests,
    regionHeading,
    regions,
    badgeHeading,
    badges,
  );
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
     * @param {import('./recap.js').RecapCard} week  The last seven days.
     */
    show(data, here, week) {
      recap.show(week);
      totals.textContent = [
        `Level ${data.level}`,
        `${count(data.streak, 'day', 'days')} in a row (best ${data.bestStreak})`,
        `${count(data.brushed, 'blade', 'blades')} brushed`,
        count(data.breaths, 'deep breath', 'deep breaths'),
        count(data.pets, 'stroke', 'strokes'),
        ...(data.breaks ? [count(data.breaks, 'break at a Claude limit', 'breaks at a Claude limit')] : []),
      ].join(' · ');

      today.textContent = '';
      today.append(...data.daily.map(questRow));

      const current = data.regions.find((region) => region.slug === here);
      hereHeading.hidden = hereStamp.hidden = hereQuests.hidden = !current;
      hereQuests.textContent = '';
      if (current) {
        hereHeading.textContent = current.mastered ? `${current.label} · mastered` : current.label;
        hereStamp.textContent = current.mastered
          ? `The ${current.stamp} stamp is gold: all five quests are finished.`
          : current.stamped
            ? `You hold the ${current.stamp} stamp. Finish all five quests to turn it gold.`
            : `The ${current.stamp} stamp: ${current.stampHow.toLowerCase()}.`;
        hereQuests.append(...current.quests.map(questRow));
      }

      const seen = data.regions.filter((region) => region.visited).length;
      const stamps = data.regions.filter((region) => region.stamped).length;
      regionHeading.textContent = `Regions · ${seen} of ${data.regions.length} visited · ${count(stamps, 'stamp', 'stamps')}`;
      regions.textContent = '';
      regions.setAttribute('aria-label', `${seen} of ${data.regions.length} regions visited`);
      for (const region of data.regions) {
        const card = el('button', 'tg-guide-region');
        card.type = 'button';
        if (region.slug === here) card.setAttribute('aria-current', 'true');
        if (region.visited) {
          card.append(el('strong', '', region.label), el('span', 'tg-guide-coord', region.coord));
          card.append(el('span', '', `${title(region.resident)}: ${region.trust}`));
          const meter = meterFor(region.trustValue, 1);
          meter.title = `How much the ${region.resident} trusts you`;
          card.append(meter);
          const finished = region.quests.filter((quest) => quest.done).length;
          const stamp = el('span', region.mastered ? 'tg-guide-stamp tg-guide-gold' : region.stamped ? 'tg-guide-stamp tg-guide-held' : 'tg-guide-stamp');
          stamp.textContent = region.mastered
            ? `${region.stamp} · gold`
            : `${region.stamped ? region.stamp : 'No stamp yet'} · ${finished} of ${region.quests.length} quests`;
          if (!region.stamped) stamp.title = `${region.stamp}: ${region.stampHow}`;
          card.append(stamp);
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
