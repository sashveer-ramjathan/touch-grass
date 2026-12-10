//! The real sky, turned into the meadow's. A host looks up the conditions somewhere on Earth; this
//! module decides what they mean here: which weather to show, which way the wind blows, and what
//! part of the day it is.

use crate::field::Weather;

/// Minutes either side of sunrise that count as dawn, and either side of sunset that count as dusk.
const TWILIGHT: u32 = 45;
/// Wind, in km/h, from which dry weather shows as a breeze.
const BREEZE_KMH: f32 = 15.0;
/// Wind, in km/h, from which rain shows as a storm.
const STORM_KMH: f32 = 45.0;

/// The light: which part of the day it is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TimeOfDay {
    Dawn,
    #[default]
    Day,
    Dusk,
    Night,
}

impl TimeOfDay {
    pub const ALL: [TimeOfDay; 4] = [TimeOfDay::Dawn, TimeOfDay::Day, TimeOfDay::Dusk, TimeOfDay::Night];

    pub fn next(self) -> TimeOfDay {
        match self {
            TimeOfDay::Dawn => TimeOfDay::Day,
            TimeOfDay::Day => TimeOfDay::Dusk,
            TimeOfDay::Dusk => TimeOfDay::Night,
            TimeOfDay::Night => TimeOfDay::Dawn,
        }
    }

    pub fn slug(self) -> &'static str {
        match self {
            TimeOfDay::Dawn => "dawn",
            TimeOfDay::Day => "day",
            TimeOfDay::Dusk => "dusk",
            TimeOfDay::Night => "night",
        }
    }

    pub fn from_slug(slug: &str) -> Option<TimeOfDay> {
        TimeOfDay::ALL.into_iter().find(|time| time.slug() == slug)
    }

    /// The part of the day, from where the sun is. `now`, `sunrise` and `sunset` are minutes since
    /// local midnight. Near the poles the sun may not rise or set at all, and then the times mean
    /// nothing: `is_day` (whether the sun is up) decides.
    pub fn from_sun(now: u32, sunrise: u32, sunset: u32, is_day: bool) -> TimeOfDay {
        if sunrise >= sunset {
            return if is_day { TimeOfDay::Day } else { TimeOfDay::Night };
        }
        if now.abs_diff(sunrise) <= TWILIGHT {
            TimeOfDay::Dawn
        } else if now.abs_diff(sunset) <= TWILIGHT {
            TimeOfDay::Dusk
        } else if now > sunrise && now < sunset {
            TimeOfDay::Day
        } else {
            TimeOfDay::Night
        }
    }
}

/// Conditions observed at a real place.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Observation {
    /// The World Meteorological Organization weather code (table 4677), as weather services report it.
    pub code: u16,
    /// Wind speed in km/h.
    pub wind_kmh: f32,
    /// The compass bearing the wind blows from, in degrees: 270 is a west wind.
    pub wind_from: f32,
}

impl Observation {
    /// The meadow weather that looks most like these conditions.
    pub fn weather(self) -> Weather {
        match self.code {
            // Thunderstorms.
            95..=99 => Weather::Storm,
            // Snowfall, snow grains and snow showers.
            71..=77 | 85 | 86 => Weather::Snow,
            // Drizzle, rain, freezing rain and rain showers.
            51..=67 | 80..=82 if self.wind_kmh >= STORM_KMH => Weather::Storm,
            51..=67 | 80..=82 => Weather::Rain,
            // Clear, cloudy or foggy: only the wind shows.
            _ if self.wind_kmh >= BREEZE_KMH => Weather::Breeze,
            _ => Weather::Clear,
        }
    }

    /// Which way the wind crosses the view, which looks north: 1.0 blows to the right (eastwards),
    /// -1.0 to the left. A wind straight from the north or south is drawn blowing right.
    pub fn wind_dir(self) -> f32 {
        let eastwards = -self.wind_from.to_radians().sin();
        if eastwards < -0.01 { -1.0 } else { 1.0 }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seen(code: u16, wind_kmh: f32) -> Weather {
        Observation {
            code,
            wind_kmh,
            wind_from: 0.0,
        }
        .weather()
    }

    #[test]
    fn dry_skies_show_only_their_wind() {
        for code in [0, 1, 2, 3, 45, 48] {
            assert_eq!(seen(code, 4.0), Weather::Clear, "code {code}");
            assert_eq!(seen(code, 30.0), Weather::Breeze, "code {code}");
        }
        // A dry gale is still not a storm: storms draw rain.
        assert_eq!(seen(0, 90.0), Weather::Breeze);
    }

    #[test]
    fn rain_is_rain_until_the_wind_makes_it_a_storm() {
        for code in [51, 55, 57, 61, 65, 67, 80, 82] {
            assert_eq!(seen(code, 10.0), Weather::Rain, "code {code}");
            assert_eq!(seen(code, 60.0), Weather::Storm, "code {code}");
        }
    }

    #[test]
    fn snow_and_thunder_are_recognised() {
        for code in [71, 73, 75, 77, 85, 86] {
            assert_eq!(seen(code, 5.0), Weather::Snow, "code {code}");
        }
        for code in [95, 96, 99] {
            assert_eq!(seen(code, 5.0), Weather::Storm, "code {code}");
        }
    }

    #[test]
    fn a_code_nobody_reports_is_fair_weather() {
        assert_eq!(seen(1234, 0.0), Weather::Clear);
    }

    #[test]
    fn a_west_wind_blows_to_the_right() {
        let from = |wind_from| {
            Observation {
                code: 0,
                wind_kmh: 20.0,
                wind_from,
            }
            .wind_dir()
        };
        assert_eq!(from(270.0), 1.0);
        assert_eq!(from(225.0), 1.0);
        assert_eq!(from(90.0), -1.0);
        assert_eq!(from(135.0), -1.0);
        assert_eq!(from(0.0), 1.0);
        assert_eq!(from(180.0), 1.0);
        assert_eq!(from(360.0), 1.0);
    }

    #[test]
    fn the_day_follows_the_sun() {
        let (sunrise, sunset) = (6 * 60, 18 * 60);
        let at = |hour: u32, minute: u32| TimeOfDay::from_sun(hour * 60 + minute, sunrise, sunset, true);
        assert_eq!(at(3, 0), TimeOfDay::Night);
        assert_eq!(at(5, 14), TimeOfDay::Night);
        assert_eq!(at(5, 15), TimeOfDay::Dawn);
        assert_eq!(at(6, 45), TimeOfDay::Dawn);
        assert_eq!(at(6, 46), TimeOfDay::Day);
        assert_eq!(at(12, 0), TimeOfDay::Day);
        assert_eq!(at(17, 15), TimeOfDay::Dusk);
        assert_eq!(at(18, 45), TimeOfDay::Dusk);
        assert_eq!(at(18, 46), TimeOfDay::Night);
        assert_eq!(at(23, 59), TimeOfDay::Night);
    }

    #[test]
    fn where_the_sun_never_sets_or_rises_only_its_being_up_counts() {
        assert_eq!(TimeOfDay::from_sun(0, 0, 0, true), TimeOfDay::Day);
        assert_eq!(TimeOfDay::from_sun(720, 0, 0, false), TimeOfDay::Night);
        assert_eq!(TimeOfDay::from_sun(10, 900, 100, true), TimeOfDay::Day);
    }

    #[test]
    fn slugs_round_trip() {
        for time in TimeOfDay::ALL {
            assert_eq!(TimeOfDay::from_slug(time.slug()), Some(time));
        }
        assert_eq!(TimeOfDay::from_slug("noon"), None);
        assert_eq!(TimeOfDay::Night.next().next(), TimeOfDay::Day);
    }
}
