//! The places you can touch grass, and how the grass behaves in each.

use serde::{Deserialize, Serialize};

use crate::field::Weather;
use crate::quest::thousands;
use crate::sky::TimeOfDay;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum RegionId {
    Highveld,
    Cape,
    Mara,
    Cotswolds,
    Scotland,
    Iceland,
    Alps,
    Hokkaido,
    Mongolia,
    Plains,
    Patagonia,
    Rottnest,
}

/// What the resident animal does when you move too fast near it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Startle {
    /// Dives down a burrow and comes up somewhere else.
    Burrow,
    /// Rolls into a ball that can be nudged around.
    Curl,
    /// Jumps on the spot you touched.
    Pounce,
    /// Runs off in a few long hops, then turns to watch.
    Bound,
    /// Not scared of anything; comes to you.
    Friendly,
}

/// What earns a region's stamp: the thing that place is known for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StampRule {
    /// Brush this many blades here in this weather.
    BrushIn(Weather, u32),
    /// Brush this many blades here at this time of day.
    BrushAt(TimeOfDay, u32),
    Cut(u32),
    Water(u32),
    /// Fill the calm meter here this many times.
    Breaths(u32),
    /// Make friends with the resident.
    Befriend,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Region {
    pub id: RegionId,
    pub slug: &'static str,
    pub label: &'static str,
    pub coord: &'static str,
    /// Where the horizon sits, as a fraction of the view height from the top.
    pub horizon: f32,
    /// Blade height multiplier.
    pub tall: f32,
    /// Blades per unit of width, relative to 1.0.
    pub density: f32,
    /// Spring stiffness multiplier: stiff turf snaps back, loose prairie rolls.
    pub stiffness: f32,
    /// Fraction of blades that carry a seed head.
    pub seed_heads: f32,
    /// The wind never fully stops here.
    pub gusty: bool,
    pub resident: &'static str,
    pub startle: Startle,
    /// The stamp earned by doing the thing only this place offers.
    pub stamp: &'static str,
    pub stamp_rule: StampRule,
}

impl Region {
    /// How to earn the stamp, in words.
    pub fn stamp_how(&self) -> String {
        match self.stamp_rule {
            StampRule::BrushIn(weather, n) => {
                let weather = match weather {
                    Weather::Clear => "clear weather",
                    Weather::Breeze => "a breeze",
                    Weather::Rain => "the rain",
                    Weather::Storm => "a storm",
                    Weather::Snow => "the snow",
                };
                format!("Brush {} blades here in {weather}", thousands(n.into()))
            }
            StampRule::BrushAt(time, n) => {
                let time = match time {
                    TimeOfDay::Dawn => "at dawn",
                    TimeOfDay::Day => "by day",
                    TimeOfDay::Dusk => "at dusk",
                    TimeOfDay::Night => "at night",
                };
                format!("Brush {} blades here {time}", thousands(n.into()))
            }
            StampRule::Cut(n) => format!("Cut {} blades here", thousands(n.into())),
            StampRule::Water(n) => format!("Water {} blades here", thousands(n.into())),
            StampRule::Breaths(1) => "Take a deep breath here".to_owned(),
            StampRule::Breaths(n) => format!("Take {n} deep breaths here"),
            StampRule::Befriend => format!("Make friends with the {}", self.resident),
        }
    }
}

#[allow(clippy::too_many_arguments)]
const fn r(
    id: RegionId,
    slug: &'static str,
    label: &'static str,
    coord: &'static str,
    grass: [f32; 5],
    resident: &'static str,
    startle: Startle,
    stamp: &'static str,
    stamp_rule: StampRule,
) -> Region {
    Region {
        id,
        slug,
        label,
        coord,
        horizon: grass[0],
        tall: grass[1],
        density: grass[2],
        stiffness: grass[3],
        seed_heads: grass[4],
        gusty: false,
        resident,
        startle,
        stamp,
        stamp_rule,
    }
}

const fn gusty(mut region: Region) -> Region {
    region.gusty = true;
    region
}

use RegionId as Id;
use StampRule as Rule;
use Startle as St;

/// Every region, in the order the picker shows them.
#[rustfmt::skip]
pub const REGIONS: [Region; 12] = [
    r(Id::Highveld, "highveld", "Highveld, South Africa", "26°S 28°E · 1,700 m", [0.44, 1.15, 0.85, 0.85, 0.30], "meerkat", St::Burrow, "Storm caller", Rule::BrushIn(Weather::Storm, 1000)),
    r(Id::Cape, "cape", "Cape Peninsula, South Africa", "34.1°S 18.4°E", [0.47, 0.85, 0.70, 1.20, 0.28], "dassie", St::Burrow, "Tablecloth layer", Rule::BrushIn(Weather::Breeze, 1000)),
    r(Id::Mara, "mara", "Maasai Mara, Kenya", "1.5°S 35.1°E", [0.47, 1.30, 0.85, 0.80, 0.38], "serval", St::Pounce, "Tall friend", Rule::Water(150)),
    r(Id::Cotswolds, "cotswolds", "Cotswolds, England", "51.8°N 1.8°W", [0.42, 0.85, 1.25, 1.10, 0.05], "hedgehog", St::Curl, "Clock blower", Rule::Breaths(1)),
    r(Id::Scotland, "scotland", "Scottish Highlands", "57.1°N 4.7°W", [0.45, 0.80, 1.15, 1.10, 0.12], "red squirrel", St::Bound, "Monster spotter", Rule::BrushAt(TimeOfDay::Night, 1000)),
    r(Id::Iceland, "iceland", "South Iceland", "63.7°N 19.5°W", [0.46, 0.60, 0.90, 1.30, 0.05], "arctic fox", St::Bound, "Geyser waker", Rule::BrushIn(Weather::Snow, 1000)),
    r(Id::Alps, "alps", "Swiss Alps", "46.6°N 8.0°E · 2,000 m", [0.46, 0.60, 1.35, 1.40, 0.03], "marmot", St::Burrow, "Bell ringer", Rule::BrushAt(TimeOfDay::Dawn, 1000)),
    r(Id::Hokkaido, "hokkaido", "Hokkaido, Japan", "43.3°N 142.4°E", [0.43, 1.00, 1.05, 1.00, 0.06], "fox", St::Pounce, "Blossom shaker", Rule::BrushIn(Weather::Rain, 1000)),
    r(Id::Mongolia, "mongolia", "Orkhon Valley, Mongolia", "47.3°N 102.8°E", [0.50, 0.75, 1.00, 0.95, 0.24], "pika", St::Burrow, "Guest of the ger", Rule::Befriend),
    r(Id::Plains, "plains", "Great Plains, USA", "38.5°N 98.8°W", [0.50, 1.40, 0.95, 0.70, 0.42], "prairie dog", St::Burrow, "Mill spinner", Rule::Cut(300)),
    gusty(r(Id::Patagonia, "patagonia", "Patagonia, Argentina", "49.3°S 72.9°W", [0.48, 0.90, 0.80, 0.75, 0.30], "armadillo", St::Curl, "Condor spotter", Rule::Breaths(2))),
    r(Id::Rottnest, "rottnest", "Rottnest Island, Australia", "32.0°S 115.5°E", [0.50, 0.70, 0.55, 1.20, 0.15], "quokka", St::Friendly, "Lamp lighter", Rule::BrushAt(TimeOfDay::Dusk, 1000)),
];

impl RegionId {
    pub const ALL: [RegionId; 12] = [
        Id::Highveld,
        Id::Cape,
        Id::Mara,
        Id::Cotswolds,
        Id::Scotland,
        Id::Iceland,
        Id::Alps,
        Id::Hokkaido,
        Id::Mongolia,
        Id::Plains,
        Id::Patagonia,
        Id::Rottnest,
    ];

    /// The data for this region.
    pub fn region(self) -> &'static Region {
        // REGIONS is declared in the same order as the enum; the test below keeps it that way.
        &REGIONS[self as usize]
    }

    pub fn slug(self) -> &'static str {
        self.region().slug
    }

    pub fn from_slug(slug: &str) -> Option<RegionId> {
        REGIONS
            .iter()
            .find(|region| region.slug == slug)
            .map(|region| region.id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn table_order_matches_the_enum() {
        for id in RegionId::ALL {
            assert_eq!(id.region().id, id);
        }
    }

    #[test]
    fn slugs_round_trip_and_are_unique() {
        for id in RegionId::ALL {
            assert_eq!(RegionId::from_slug(id.slug()), Some(id));
        }
        let mut slugs: Vec<_> = REGIONS.iter().map(|region| region.slug).collect();
        slugs.sort_unstable();
        slugs.dedup();
        assert_eq!(slugs.len(), REGIONS.len());
        assert_eq!(RegionId::from_slug("atlantis"), None);
    }

    #[test]
    fn every_stamp_says_how_it_is_earned_and_asks_for_something() {
        for region in &REGIONS {
            let how = region.stamp_how();
            assert!(how.len() > 10, "{}: {how}", region.slug);
            let asks = match region.stamp_rule {
                StampRule::BrushIn(_, n)
                | StampRule::BrushAt(_, n)
                | StampRule::Cut(n)
                | StampRule::Water(n)
                | StampRule::Breaths(n) => n,
                StampRule::Befriend => 1,
            };
            assert!(asks > 0, "{}", region.slug);
        }
        assert_eq!(
            Id::Highveld.region().stamp_how(),
            "Brush 1,000 blades here in a storm"
        );
        assert_eq!(Id::Mongolia.region().stamp_how(), "Make friends with the pika");
        assert_eq!(Id::Cotswolds.region().stamp_how(), "Take a deep breath here");
    }

    #[test]
    fn grass_values_are_sane() {
        for region in &REGIONS {
            assert!((0.3..0.6).contains(&region.horizon), "{}", region.slug);
            assert!(region.tall > 0.0 && region.density > 0.0 && region.stiffness > 0.0);
            assert!((0.0..=1.0).contains(&region.seed_heads));
        }
    }
}
