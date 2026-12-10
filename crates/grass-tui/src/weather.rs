//! The real sky over a real place, for the meadow to copy.
//!
//! Open-Meteo finds a typed city and reports its weather; no key is needed. Only when the player
//! asks with `--locate` does GeoJS guess the city from this machine's public IP address. Nothing
//! else is sent anywhere, and nothing at all unless a city or `--locate` was given.
//!
//! The requests run on their own thread, so a slow network never stalls the grass.

use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::Duration;

use grass_core::{Observation, TimeOfDay, Weather};
use serde_json::Value;

const GEOCODE: &str = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST: &str = "https://api.open-meteo.com/v1/forecast";
const LOCATE: &str = "https://get.geojs.io/v1/ip/geo.json";
/// The weather service updates every quarter of an hour.
const REFRESH: Duration = Duration::from_secs(15 * 60);
/// After a failure, try again sooner.
const RETRY: Duration = Duration::from_secs(60);
const TIMEOUT: Duration = Duration::from_secs(8);

/// How the player said where they are.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Source {
    City(String),
    /// Guess from the public IP address.
    Ip,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Place {
    pub name: String,
    pub latitude: f64,
    pub longitude: f64,
}

/// The sky over a place, already turned into what the meadow can show.
#[derive(Debug, Clone, PartialEq)]
pub struct Sky {
    pub place: String,
    pub temp_c: f64,
    pub weather: Weather,
    /// 1.0 blows to the right, -1.0 to the left.
    pub wind_dir: f32,
    pub time: TimeOfDay,
}

impl Sky {
    /// "Reykjavik, Iceland: 3°C, snow".
    pub fn describe(&self) -> String {
        // Rounding first keeps "-0" off the screen.
        let degrees = self.temp_c.round() as i64;
        format!("{}: {degrees}°C, {}", self.place, self.weather.slug())
    }
}

/// Minutes since midnight in a local time like "2026-12-10T15:33".
fn minutes(stamp: &Value) -> Option<u32> {
    let (_, time) = stamp.as_str()?.split_once('T')?;
    let (hours, rest) = time.split_once(':')?;
    let hours: u32 = hours.parse().ok()?;
    let mins: u32 = rest.get(..2)?.parse().ok()?;
    (hours < 24 && mins < 60).then_some(hours * 60 + mins)
}

/// "Springfield, Illinois, United States", without blanks or repeats ("Singapore, Singapore").
fn joined(parts: &[Option<&str>]) -> String {
    let mut seen: Vec<&str> = Vec::new();
    for part in parts.iter().flatten().map(|part| part.trim()) {
        if !part.is_empty() && !seen.contains(&part) {
            seen.push(part);
        }
    }
    seen.join(", ")
}

fn coordinates(latitude: Option<f64>, longitude: Option<f64>) -> Option<(f64, f64)> {
    let (latitude, longitude) = (latitude?, longitude?);
    ((-90.0..=90.0).contains(&latitude) && (-180.0..=180.0).contains(&longitude))
        .then_some((latitude, longitude))
}

/// The best match in Open-Meteo's answer to a search for a city.
pub fn parse_place(json: &str) -> Option<Place> {
    let answer: Value = serde_json::from_str(json).ok()?;
    let first = answer.get("results")?.get(0)?;
    let (latitude, longitude) = coordinates(first["latitude"].as_f64(), first["longitude"].as_f64())?;
    let name = joined(&[first["name"].as_str(), first["country"].as_str()]);
    (!name.is_empty()).then_some(Place {
        name,
        latitude,
        longitude,
    })
}

/// The place in GeoJS's answer, which sends the coordinates as text.
pub fn parse_located(json: &str) -> Option<Place> {
    let answer: Value = serde_json::from_str(json).ok()?;
    let number = |key: &str| answer[key].as_str().and_then(|text| text.parse::<f64>().ok());
    let (latitude, longitude) = coordinates(number("latitude"), number("longitude"))?;
    let name = joined(&[answer["city"].as_str(), answer["country"].as_str()]);
    Some(Place {
        name: if name.is_empty() {
            "Where you are".to_owned()
        } else {
            name
        },
        latitude,
        longitude,
    })
}

/// The sky in Open-Meteo's forecast for `place`.
pub fn parse_sky(place: &str, json: &str) -> Option<Sky> {
    let report: Value = serde_json::from_str(json).ok()?;
    let current = report.get("current")?;
    let observation = Observation {
        code: u16::try_from(current["weather_code"].as_u64()?).ok()?,
        wind_kmh: current["wind_speed_10m"].as_f64()? as f32,
        wind_from: current["wind_direction_10m"].as_f64()? as f32,
    };
    let now = minutes(&current["time"])?;
    let is_day = current["is_day"].as_u64() == Some(1);
    // Near the poles there may be no sunrise or sunset today. Equal times tell the core to go by
    // whether the service says it is day.
    let sun = minutes(&report["daily"]["sunrise"][0]).zip(minutes(&report["daily"]["sunset"][0]));
    let (sunrise, sunset) = sun.unwrap_or((0, 0));
    Some(Sky {
        place: place.to_owned(),
        temp_c: current["temperature_2m"].as_f64()?,
        weather: observation.weather(),
        wind_dir: observation.wind_dir(),
        time: TimeOfDay::from_sun(now, sunrise, sunset, is_day),
    })
}

fn get(agent: &ureq::Agent, url: &str, query: &[(&str, &str)], service: &str) -> Result<String, String> {
    let mut request = agent.get(url);
    for (key, value) in query {
        request = request.query(key, value);
    }
    let mut response = request.call().map_err(|error| match error {
        ureq::Error::StatusCode(code) => format!("the {service} service answered {code}"),
        _ => format!("the {service} service could not be reached"),
    })?;
    response
        .body_mut()
        .read_to_string()
        .map_err(|_| format!("the {service} service sent something unexpected"))
}

fn find(agent: &ureq::Agent, source: &Source) -> Result<Place, String> {
    match source {
        Source::City(city) => {
            let query = [
                ("name", city.as_str()),
                ("count", "1"),
                ("language", "en"),
                ("format", "json"),
            ];
            parse_place(&get(agent, GEOCODE, &query, "weather")?)
                .ok_or_else(|| format!("no place called \"{city}\" was found"))
        }
        Source::Ip => parse_located(&get(agent, LOCATE, &[], "location")?)
            .ok_or_else(|| "your city could not be worked out; name it with --city".to_owned()),
    }
}

fn sky_over(agent: &ureq::Agent, place: &Place) -> Result<Sky, String> {
    let (latitude, longitude) = (place.latitude.to_string(), place.longitude.to_string());
    let query = [
        ("latitude", latitude.as_str()),
        ("longitude", longitude.as_str()),
        (
            "current",
            "temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day",
        ),
        ("daily", "sunrise,sunset"),
        ("timezone", "auto"),
        ("forecast_days", "1"),
    ];
    parse_sky(&place.name, &get(agent, FORECAST, &query, "weather")?)
        .ok_or_else(|| "the weather service sent something unexpected".to_owned())
}

fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .timeout_global(Some(TIMEOUT))
        .build()
        .into()
}

/// Looks up the sky over wherever the source says, once.
pub fn look(source: &Source) -> Result<Sky, String> {
    let agent = agent();
    sky_over(&agent, &find(&agent, source)?)
}

/// Starts watching the sky over wherever `source` says. Each report, or the reason there is none,
/// arrives on the returned channel: one straight away, then one every quarter of an hour.
pub fn watch(source: Source) -> Receiver<Result<Sky, String>> {
    let (send, receive) = mpsc::channel();
    thread::spawn(move || {
        let agent = agent();
        let mut place: Option<Place> = None;
        loop {
            let report = match &place {
                Some(place) => sky_over(&agent, place),
                None => find(&agent, &source).and_then(|found| {
                    let sky = sky_over(&agent, &found);
                    place = Some(found);
                    sky
                }),
            };
            let pause = if report.is_ok() { REFRESH } else { RETRY };
            // The meadow has closed: stop.
            if send.send(report).is_err() {
                return;
            }
            thread::sleep(pause);
        }
    });
    receive
}

#[cfg(test)]
mod tests {
    use super::*;

    const FORECAST_ANSWER: &str = r#"{
        "latitude": 64.125, "longitude": -21.875, "timezone": "Atlantic/Reykjavik",
        "current": {"time": "2026-12-10T15:45", "interval": 900, "temperature_2m": -0.4,
                    "weather_code": 73, "wind_speed_10m": 22.3, "wind_direction_10m": 95, "is_day": 0},
        "daily": {"time": ["2026-12-10"], "sunrise": ["2026-12-10T11:07"], "sunset": ["2026-12-10T15:33"]}
    }"#;

    #[test]
    fn a_forecast_becomes_weather_wind_and_light() {
        let sky = parse_sky("Reykjavik, Iceland", FORECAST_ANSWER).unwrap();
        assert_eq!(sky.weather, Weather::Snow);
        assert_eq!(sky.wind_dir, -1.0, "an east wind blows to the left");
        assert_eq!(sky.time, TimeOfDay::Dusk, "twelve minutes after sunset");
        assert_eq!(sky.describe(), "Reykjavik, Iceland: 0°C, snow");
    }

    #[test]
    fn a_day_without_a_sunrise_goes_by_whether_it_is_day() {
        let polar = FORECAST_ANSWER
            .replace(r#""sunrise": ["2026-12-10T11:07"]"#, r#""sunrise": [null]"#)
            .replace(r#""weather_code": 73"#, r#""weather_code": 0"#);
        let sky = parse_sky("Longyearbyen", &polar).unwrap();
        assert_eq!((sky.time, sky.weather), (TimeOfDay::Night, Weather::Breeze));
    }

    #[test]
    fn a_broken_forecast_is_refused_rather_than_guessed() {
        assert_eq!(parse_sky("x", ""), None);
        assert_eq!(parse_sky("x", "{}"), None);
        assert_eq!(parse_sky("x", r#"{"current":{"time":"2026-12-10T15:45"}}"#), None);
        let no_time = FORECAST_ANSWER.replace("2026-12-10T15:45", "soon");
        assert_eq!(parse_sky("x", &no_time), None);
        let silly = FORECAST_ANSWER.replace(r#""weather_code": 73"#, r#""weather_code": -4"#);
        assert_eq!(parse_sky("x", &silly), None);
    }

    #[test]
    fn the_best_match_for_a_city_is_taken() {
        let answer = r#"{"results":[
            {"name":"Singapore","latitude":1.28967,"longitude":103.85007,"country":"Singapore","admin1":"Central"},
            {"name":"Singapore","latitude":-24.8,"longitude":30.6,"country":"South Africa"}]}"#;
        let place = parse_place(answer).unwrap();
        assert_eq!(place.name, "Singapore", "the country is not said twice");
        assert_eq!((place.latitude, place.longitude), (1.28967, 103.85007));
        // Nothing matched: the service leaves "results" out.
        assert_eq!(parse_place(r#"{"generationtime_ms":0.5}"#), None);
        assert_eq!(
            parse_place(r#"{"results":[{"name":"Nowhere","latitude":900,"longitude":0}]}"#),
            None
        );
        assert_eq!(parse_place("<html>"), None);
    }

    #[test]
    fn a_place_guessed_from_the_address_has_text_coordinates() {
        let answer = r#"{"city":"Wellington","country":"New Zealand","latitude":"-41.2866","longitude":"174.7756","ip":"192.0.2.1"}"#;
        let place = parse_located(answer).unwrap();
        assert_eq!(place.name, "Wellington, New Zealand");
        assert_eq!((place.latitude, place.longitude), (-41.2866, 174.7756));
        // No city known: the coordinates are still good.
        let unnamed = parse_located(r#"{"latitude":"10.5","longitude":"20.25"}"#).unwrap();
        assert_eq!(unnamed.name, "Where you are");
        assert_eq!(
            parse_located(r#"{"city":"X","latitude":"nil","longitude":"20"}"#),
            None
        );
        assert_eq!(parse_located(r#"{"city":"X"}"#), None);
    }

    #[test]
    fn clock_times_are_read_strictly() {
        let at = |text: &str| minutes(&Value::String(text.to_owned()));
        assert_eq!(at("2026-12-10T00:00"), Some(0));
        assert_eq!(at("2026-12-10T23:59"), Some(1439));
        assert_eq!(at("2026-12-10T07:05:30"), Some(425));
        assert_eq!(at("2026-12-10T24:00"), None);
        assert_eq!(at("2026-12-10"), None);
        assert_eq!(minutes(&Value::Null), None);
    }
}
