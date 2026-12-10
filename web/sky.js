// @ts-check
// The real sky over a city the player typed. Requests go to Open-Meteo (open-meteo.com, no account
// or key): one to find places matching what was typed, one for the conditions at the place chosen.
// Nothing is sent but the typed text and then the place's coordinates. What the conditions mean for
// the meadow is the core's decision.
//
// Only when the player presses "Find me" is one request made to GeoJS (geojs.io), which answers
// with the city their public IP address suggests.

/**
 * @typedef {object} Place  Somewhere the weather service knows.
 * @property {string} name      "Cape Town"
 * @property {string} label     "Cape Town, Western Cape, South Africa": enough to tell namesakes apart.
 * @property {string} short     "Cape Town, South Africa"
 * @property {number} latitude
 * @property {number} longitude
 */

/**
 * @typedef {object} Sky  Conditions at a real place.
 * @property {string} city     What was asked for.
 * @property {string} place    What was found, for example "Reykjavik, Iceland".
 * @property {number} tempC
 * @property {number} code     WMO weather code.
 * @property {number} windKmh
 * @property {number} windFrom Bearing the wind blows from, in degrees.
 * @property {boolean} isDay
 * @property {number} now      Minutes since local midnight there, when fetched.
 * @property {number} sunrise  Minutes since local midnight.
 * @property {number} sunset
 * @property {number} at       When it was fetched, as `Date.now()`.
 */

const FIND = 'https://geocoding-api.open-meteo.com/v1/search';
const CONDITIONS = 'https://api.open-meteo.com/v1/forecast';
const LOCATE = 'https://get.geojs.io/v1/ip/geo.json';
const TIMEOUT_MS = 8000;
/** Conditions are reported every 15 minutes, so there is no point asking more often. */
export const REFRESH_MS = 15 * 60 * 1000;

/** Minutes since midnight in a local time like "2026-12-10T15:33". @param {unknown} stamp */
function minutes(stamp) {
  const match = typeof stamp === 'string' ? /T(\d\d):(\d\d)/.exec(stamp) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

/**
 * @param {string} url @param {Record<string, string | number>} query @param {typeof fetch} fetcher
 * @param {string} [service]  What to call the service when it fails.
 */
async function ask(url, query, fetcher, service = 'weather') {
  const address = new URL(url);
  for (const [key, value] of Object.entries(query)) address.searchParams.set(key, String(value));
  let response;
  try {
    response = await fetcher(address, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    throw new Error(`the ${service} service could not be reached`);
  }
  if (!response.ok) throw new Error(`the ${service} service answered ${response.status}`);
  return /** @type {Promise<any>} */ (response.json());
}

/** @param {unknown[]} parts  Joined with commas, skipping blanks and repeats ("Singapore, Singapore"). */
const joined = (parts) => [...new Set(parts.filter((part) => typeof part === 'string' && part))].join(', ');

/**
 * Places whose names start like `text`, best match first. Throws an Error fit to show the player.
 * @param {string} text
 * @param {number} [count]
 * @param {typeof fetch} [fetcher]
 * @returns {Promise<Place[]>}
 */
export async function findPlaces(text, count = 6, fetcher = fetch) {
  const answer = await ask(FIND, { name: text.trim(), count, language: 'en', format: 'json' }, fetcher);
  /** @type {any[]} */
  const results = Array.isArray(answer?.results) ? answer.results : [];
  return results
    .filter((found) => typeof found?.name === 'string' && typeof found.latitude === 'number' && typeof found.longitude === 'number')
    .map((found) => ({
      name: found.name,
      label: joined([found.name, found.admin1, found.country]),
      short: joined([found.name, found.country]),
      latitude: found.latitude,
      longitude: found.longitude,
    }));
}

/**
 * Guesses where the player is from their public IP address. Called only when they ask. Throws an
 * Error fit to show them.
 * @param {typeof fetch} [fetcher]
 * @returns {Promise<Place>}
 */
export async function locate(fetcher = fetch) {
  const answer = await ask(LOCATE, {}, fetcher, 'location');
  // GeoJS sends the coordinates as text.
  const number = (/** @type {unknown} */ raw) => (typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN);
  const latitude = number(answer?.latitude);
  const longitude = number(answer?.longitude);
  const name = typeof answer?.city === 'string' ? answer.city.trim().slice(0, 80) : '';
  if (!name || !(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) {
    throw new Error('your city could not be worked out, so type it instead');
  }
  return { name, label: joined([name, answer.region, answer.country]), short: joined([name, answer.country]), latitude, longitude };
}

/**
 * Looks up the conditions now in a place the player picked, or in the best match for a city they
 * typed. Throws an Error with a message fit to show the player.
 * @param {string} city          What the player sees in the city box.
 * @param {Place | null} [place] The place they picked from the suggestions, if they did.
 * @param {typeof fetch} [fetcher]
 * @returns {Promise<Sky>}
 */
export async function fetchSky(city, place = null, fetcher = fetch) {
  const found = place ?? (await findPlaces(city, 1, fetcher))[0];
  if (!found) throw new Error(`no place called "${city}" was found`);
  const report = await ask(
    CONDITIONS,
    {
      latitude: found.latitude,
      longitude: found.longitude,
      current: 'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day',
      daily: 'sunrise,sunset',
      timezone: 'auto',
      forecast_days: 1,
    },
    fetcher,
  );
  const current = report?.current ?? {};
  const sky = {
    city,
    place: found.short,
    tempC: Number(current.temperature_2m),
    code: Number(current.weather_code),
    windKmh: Number(current.wind_speed_10m),
    windFrom: Number(current.wind_direction_10m),
    isDay: current.is_day === 1,
    now: minutes(current.time),
    sunrise: minutes(report?.daily?.sunrise?.[0]),
    sunset: minutes(report?.daily?.sunset?.[0]),
    at: Date.now(),
  };
  for (const key of /** @type {const} */ (['tempC', 'code', 'windKmh', 'windFrom', 'now'])) {
    if (!Number.isFinite(sky[key])) throw new Error('the weather service sent something unexpected');
  }
  // Near the poles there may be no sunrise or sunset today. Equal times tell the core to go by isDay.
  if (!Number.isFinite(sky.sunrise) || !Number.isFinite(sky.sunset)) sky.sunrise = sky.sunset = 0;
  return sky;
}

/** Minutes since local midnight at the place, now. @param {Sky} sky */
export function minutesNow(sky) {
  return Math.floor(sky.now + (Date.now() - sky.at) / 60000) % 1440;
}

/** Whether the sun is up there now, going by the clock once the report has aged. @param {Sky} sky */
export function sunIsUp(sky) {
  if (sky.sunrise >= sky.sunset) return sky.isDay;
  const now = minutesNow(sky);
  return now > sky.sunrise && now < sky.sunset;
}
