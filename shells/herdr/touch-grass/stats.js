// What the Touch Grass panel shows, worked out from the saved progress. Nothing here touches
// Herdr, so it can be tested on its own (shells/herdr/tests/check.mjs).

/** A usage limit lasts at most five hours: an older note of one is stale. */
export const LIMIT_WINDOW_SECS = 5 * 60 * 60;
export const BADGES = 13;
/** Every region's slug, with its name as it reads after "Last in". */
export const PLACES = {
  highveld: "the Highveld", cape: "the Cape Peninsula", mara: "the Maasai Mara", cotswolds: "the Cotswolds",
  scotland: "the Scottish Highlands", iceland: "South Iceland", alps: "the Swiss Alps", hokkaido: "Hokkaido",
  mongolia: "the Orkhon Valley", plains: "the Great Plains", patagonia: "Patagonia", rottnest: "Rottnest Island",
};
export const REGIONS = Object.keys(PLACES).length;

const count = (value) => (Array.isArray(value) ? value.length : 0);
const number = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

export function thousands(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export const plural = (n, one, many) => `${thousands(n)} ${n === 1 ? one : many}`;

/** Where the terminal app keeps progress by default, for a home folder on a platform
 *  ("windows", "macos" or "linux"; guessed from the folder when not given). */
export function stateDir(home, platform) {
  const base = home.replace(/\\/g, "/").replace(/\/$/, "");
  const on = platform ?? (/^[A-Za-z]:\//.test(base) ? "windows" : base.startsWith("/Users/") ? "macos" : "linux");
  if (on === "windows") return `${base}/AppData/Roaming/touch-grass`;
  if (on === "macos") return `${base}/Library/Application Support/touch-grass`;
  return `${base}/.local/state/touch-grass`;
}

/** The level for this much experience, and how far through it the player is (0 to 1). The core's
 *  curve: level n starts at 30 * (n - 1) * n. */
export function levelOf(xp) {
  let level = 1;
  while (xp >= 30 * level * (level + 1)) level++;
  const floor = 30 * (level - 1) * level;
  return { level, part: (xp - floor) / (30 * level * (level + 1) - floor) };
}

/** When the limit in the Claude Code plugin's note was reached, in seconds since 1970, if the
 *  note is a time and still fresh at `now` (seconds). Otherwise 0. */
export function readLimit(note, now) {
  const text = typeof note === "string" ? note.trim() : "";
  const when = /^\d{1,12}$/.test(text) ? Number(text) : 0;
  return when > 0 && when <= now + 60 && now - when < LIMIT_WINDOW_SECS ? when : 0;
}

/** Saved progress as text, parsed. Null for anything that is not a saved object. */
export function parseProgress(text) {
  try {
    const saved = text ? JSON.parse(text) : null;
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Everything the panel says about saved progress `p` at time `nowMs`.
 * `mood` is "today" (been today), "due" (the streak is alive but not extended today) or "gone".
 */
export function summary(p, nowMs) {
  const { level, part } = levelOf(number(p.xp));
  const today = Math.floor(nowMs / 86400000);
  const streak = number(p.streak);
  const been = p.last_day === today;
  // A streak is alive today and tomorrow; after that it is over, whatever the file says.
  const alive = been || p.last_day === today - 1;
  const days = plural(streak, "day", "days");
  const daily = p.daily && p.daily.day === today ? count(p.daily.done) : 0;

  const lines = [];
  if (number(p.best_streak) > streak || !alive) lines.push(`Best streak: ${plural(number(p.best_streak), "day", "days")}`);
  if (count(p.mastered)) lines.push(`${plural(count(p.mastered), "region", "regions")} mastered`);
  if (number(p.breaks)) lines.push(`${plural(number(p.breaks), "break", "breaks")} taken at a Claude limit`);
  if (typeof p.last_region === "string" && PLACES[p.last_region]) lines.push(`Last in ${PLACES[p.last_region]}`);

  return {
    level,
    part: Math.min(1, Math.max(0, part)),
    mood: been ? "today" : alive ? "due" : "gone",
    streak: been ? `${days} · touched today` : alive ? `${days} · not yet today` : "Not touched lately",
    tiles: [
      ["brushed", thousands(number(p.brushed)), "blades brushed"],
      ["breaths", thousands(number(p.breaths)), "deep breaths"],
      ["stamps", `${count(p.stamps)} of ${REGIONS}`, "stamps"],
      ["badges", `${count(p.badges)} of ${BADGES}`, "badges"],
      ["regions", `${count(p.visited)} of ${REGIONS}`, "regions visited"],
      ["daily", `${daily} of 3`, "of today's quests"],
    ],
    lines,
  };
}
