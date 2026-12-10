// @ts-check
// The real sky over a city the player typed. Two requests to Open-Meteo (open-meteo.com, no account
// or key): one to find the city, one for the conditions there now. Nothing is sent but the city's
// name and then its coordinates. What the conditions mean for the meadow is the core's decision.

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
const TIMEOUT_MS = 8000;
/** Conditions are reported every 15 minutes, so there is no point asking more often. */
export const REFRESH_MS = 15 * 60 * 1000;

/** Minutes since midnight in a local time like "2026-12-10T15:33". @param {unknown} stamp */
function minutes(stamp) {
  const match = typeof stamp === 'string' ? /T(\d\d):(\d\d)/.exec(stamp) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

/** @param {string} url @param {Record<string, string | number>} query @param {typeof fetch} fetcher */
async function ask(url, query, fetcher) {
  const address = new URL(url);
  for (const [key, value] of Object.entries(query)) address.searchParams.set(key, String(value));
  let response;
  try {
    response = await fetcher(address, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    throw new Error('the weather service could not be reached');
  }
  if (!response.ok) throw new Error(`the weather service answered ${response.status}`);
  return /** @type {Promise<any>} */ (response.json());
}

/**
 * Looks up the conditions in `city` now. Throws an Error with a message fit to show the player.
 * @param {string} city
 * @param {typeof fetch} [fetcher]
 * @returns {Promise<Sky>}
 */
export async function fetchSky(city, fetcher = fetch) {
  const found = (await ask(FIND, { name: city, count: 1, language: 'en', format: 'json' }, fetcher))?.results?.[0];
  if (!found || typeof found.latitude !== 'number' || typeof found.longitude !== 'number') {
    throw new Error(`no place called "${city}" was found`);
  }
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
    // "Reykjavik, Iceland", but plain "Singapore".
    place: [...new Set([found.name, found.country].filter((part) => typeof part === 'string' && part))].join(', '),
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
