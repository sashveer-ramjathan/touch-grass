//! The core, exposed to JavaScript for the VS Code webview and the IntelliJ browser panel.
//!
//! The page owns the canvas and the GPU; this crate owns the simulation and the player's progress.
//! Each frame the page calls [`Meadow::step`] and then [`Meadow::blades`], which returns every blade
//! as [`STRIDE`] numbers that can be handed to the GPU as they are.

use grass_core::look::Body;
use grass_core::{
    Badge, Blade, Calm, Field, Mood, Observation, Pointer, Progress, Quest, REGIONS, RegionId, Scene,
    TimeOfDay, Tool, Trust, Weather,
};
use serde::Serialize;
use wasm_bindgen::prelude::*;

/// Numbers per blade in [`Meadow::blades`]:
/// root x, root y, joint x, joint y, tip x, tip y, half-width, and row plus flags.
pub const STRIDE: usize = 8;
/// Added to the last number of a blade that carries a seed head.
pub const FLAG_SEEDED: f32 = 16.0;
/// Added to the last number of a blade that has been cut.
pub const FLAG_CUT: f32 = 32.0;

#[wasm_bindgen]
pub struct Meadow {
    field: Field,
    region: RegionId,
    pointer: Option<Pointer>,
    /// The light the page is drawing, which some stamps ask for.
    time: TimeOfDay,
}

#[wasm_bindgen]
impl Meadow {
    /// Grows a meadow. `detail` scales the number of blades (1 is the full field). Throws if the
    /// region is not one of the known slugs.
    #[wasm_bindgen(constructor)]
    pub fn new(region: &str, width: f32, height: f32, seed: u32, detail: f32) -> Result<Meadow, JsError> {
        Self::grow(region, width, height, seed, detail)
            .ok_or_else(|| JsError::new(&format!("unknown region '{region}'")))
    }

    /// Advances by `dt` seconds and records what happened in `game`.
    ///
    /// Returns eight counts: blades brushed, cut and watered, strokes of the resident, times it was
    /// startled, the new level if the player just reached one (otherwise 0), 1 if the calm meter
    /// just filled (a deep breath), and how many lines of news wait in [`Game::take_news`].
    pub fn step(&mut self, dt: f32, game: &mut Game) -> Vec<u32> {
        let events = self.field.step(dt, self.pointer);
        let speed = self.pointer.map(|pointer| pointer.vx.hypot(pointer.vy));
        let scene = Scene {
            weather: self.field.weather(),
            time: self.time,
        };
        let outcome = game
            .progress
            .play(self.region, scene, &events, &mut game.calm, dt, speed);
        game.news.extend(outcome.messages());
        vec![
            events.brushed,
            events.cut,
            events.watered,
            events.pets,
            events.startled,
            outcome.level.unwrap_or(0),
            u32::from(outcome.breath),
            u32::try_from(game.news.len()).unwrap_or(u32::MAX),
        ]
    }

    /// Moves the pointer. Position is in field units, speed in units per second.
    /// `tool` is "hand", "shears" or "water"; anything else is treated as a hand.
    #[wasm_bindgen(js_name = setPointer)]
    pub fn set_pointer(&mut self, x: f32, y: f32, vx: f32, vy: f32, down: bool, tool: &str) {
        let tool = Tool::from_slug(tool).unwrap_or_default();
        self.pointer = Some(Pointer {
            x,
            y,
            vx,
            vy,
            down,
            tool,
        });
    }

    /// The pointer has left the meadow.
    #[wasm_bindgen(js_name = clearPointer)]
    pub fn clear_pointer(&mut self) {
        self.pointer = None;
    }

    /// Sets the weather by slug. Returns false, and changes nothing, for an unknown one.
    #[wasm_bindgen(js_name = setWeather)]
    pub fn set_weather(&mut self, weather: &str) -> bool {
        match Weather::from_slug(weather) {
            Some(weather) => {
                self.field.set_weather(weather);
                true
            }
            None => false,
        }
    }

    /// Positive blows left to right, negative right to left.
    /// Sets the light: "dawn", "day", "dusk" or "night". Returns false for anything else.
    #[wasm_bindgen(js_name = setTime)]
    pub fn set_time(&mut self, time: &str) -> bool {
        match TimeOfDay::from_slug(time) {
            Some(time) => {
                self.time = time;
                true
            }
            None => false,
        }
    }

    #[wasm_bindgen(js_name = setWindDir)]
    pub fn set_wind_dir(&mut self, dir: f32) {
        self.field.set_wind_dir(dir);
    }

    /// How hard the wind is blowing, 0 to 1, signed by its direction.
    pub fn wind(&self) -> f32 {
        let wind = self.field.wind();
        wind.strength * wind.dir
    }

    #[wasm_bindgen(js_name = bladeCount)]
    pub fn blade_count(&self) -> usize {
        self.field.blades().len()
    }

    /// The index of the first blade that stands in front of the resident. Draw the blades before
    /// it, then the resident, then the rest.
    #[wasm_bindgen(js_name = frontStart)]
    pub fn front_start(&self) -> usize {
        self.field.front_start()
    }

    /// Every blade, far to near, as a `Float32Array` of [`STRIDE`] numbers each.
    pub fn blades(&self) -> Vec<f32> {
        pack(self.field.blades())
    }

    /// The resident animal as five numbers: x and y of its feet, facing (1 right, -1 left), how far
    /// its walk has bounced it off the ground, and its mood (0 idle, 1 wandering, 2 curious,
    /// 3 being stroked, 4 startled, 5 curled up, 6 hiding).
    pub fn resident(&self) -> Vec<f32> {
        let resident = self.field.resident();
        let mood = match resident.mood {
            Mood::Idle => 0.0,
            Mood::Wander => 1.0,
            Mood::Curious => 2.0,
            Mood::Petted => 3.0,
            Mood::Startled => 4.0,
            Mood::Curled => 5.0,
            Mood::Hidden => 6.0,
        };
        vec![resident.x, resident.y, resident.facing, resident.hop, mood]
    }
}

impl Meadow {
    fn grow(region: &str, width: f32, height: f32, seed: u32, detail: f32) -> Option<Meadow> {
        let region = RegionId::from_slug(region)?;
        let field = Field::with_detail(region, width, height, u64::from(seed), detail);
        Some(Meadow {
            field,
            region,
            pointer: None,
            time: TimeOfDay::default(),
        })
    }
}

/// The player's progress: the same data, in the same JSON, that the terminal app saves.
#[wasm_bindgen]
pub struct Game {
    progress: Progress,
    fresh: bool,
    /// The calm meter. It belongs to this sitting and is not saved.
    calm: Calm,
    /// Things earned and not yet announced, one line each.
    news: Vec<String>,
}

#[derive(Serialize)]
struct BadgeInfo {
    slug: &'static str,
    label: &'static str,
    how: &'static str,
    earned: bool,
}

impl BadgeInfo {
    fn of(badge: Badge, earned: bool) -> Self {
        BadgeInfo {
            slug: badge.slug(),
            label: badge.label(),
            how: badge.how(),
            earned,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GuideRegion {
    slug: &'static str,
    label: &'static str,
    coord: &'static str,
    resident: &'static str,
    stamp: &'static str,
    visited: bool,
    stamped: bool,
    trust: &'static str,
    /// Trust as a number, 0.0 to 1.0.
    trust_value: f32,
    /// How the stamp is earned, and how far along it is.
    stamp_how: String,
    stamp_have: u64,
    stamp_need: u64,
    /// All five quests are finished: the stamp is gold.
    mastered: bool,
    quests: Vec<Quest>,
}

/// One thing done this week: a count and what it counts.
#[derive(Serialize)]
struct Fact {
    count: String,
    label: &'static str,
}

/// The week's recap as the card draws it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RecapCard {
    /// The date of the last day covered, like "10 December 2026".
    ending: String,
    headline: String,
    standing: String,
    weekdays: [&'static str; 7],
    by_day: [u64; 7],
    been: [bool; 7],
    facts: Vec<Fact>,
    earned: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Guide {
    regions: Vec<GuideRegion>,
    badges: Vec<BadgeInfo>,
    /// Today's three quests.
    daily: Vec<Quest>,
    breaks: u64,
    level: u32,
    streak: u32,
    best_streak: u32,
    brushed: u64,
    cut: u64,
    watered: u64,
    pets: u64,
    breaths: u64,
}

#[wasm_bindgen]
impl Game {
    /// Loads progress from saved JSON. Empty or unreadable text starts afresh; `fresh` says so.
    #[wasm_bindgen(constructor)]
    pub fn new(json: &str) -> Game {
        let (progress, fresh) = match serde_json::from_str(json) {
            Ok(progress) => (progress, false),
            Err(_) => (Progress::default(), true),
        };
        Game {
            progress,
            fresh,
            calm: Calm::default(),
            news: Vec::new(),
        }
    }

    /// How full the calm meter is, 0.0 to 1.0. Slow, steady movement fills it.
    pub fn calm(&self) -> f32 {
        self.calm.level()
    }

    /// Times the calm meter has been filled.
    pub fn breaths(&self) -> f64 {
        self.progress.breaths as f64
    }

    /// What was earned since this was last called, as a JSON array of lines to show the player.
    #[wasm_bindgen(js_name = takeNews)]
    pub fn take_news(&mut self) -> String {
        let news = std::mem::take(&mut self.news);
        serde_json::to_string(&news).unwrap_or_default()
    }

    /// Records a break taken while Claude was at its limit; `limit` is when the limit was reached,
    /// in seconds since 1970. Returns true if it paid: one limit pays once.
    #[wasm_bindgen(js_name = takeBreak)]
    pub fn take_break(&mut self, limit: f64) -> bool {
        if !limit.is_finite() || limit < 1.0 {
            return false;
        }
        let paid = self.progress.take_break(limit as u64);
        if paid {
            self.news
                .push("A break while Claude is at its limit: well timed".to_owned());
            self.news.extend(self.progress.settle().messages());
        }
        paid
    }

    /// Folds in progress that another host saved (the terminal app, another window). Returns false
    /// if the text is not saved progress.
    pub fn merge(&mut self, json: &str) -> bool {
        match serde_json::from_str::<Progress>(json) {
            Ok(other) => {
                self.progress.merge(&other);
                true
            }
            Err(_) => false,
        }
    }

    /// The field guide as JSON: every region with whether it was visited, its stamp and how its
    /// resident feels; every badge; and the totals.
    #[wasm_bindgen(js_name = guideJson)]
    pub fn guide_json(&self) -> String {
        let progress = &self.progress;
        let guide = Guide {
            regions: REGIONS
                .iter()
                .map(|region| GuideRegion {
                    slug: region.slug,
                    label: region.label,
                    coord: region.coord,
                    resident: region.resident,
                    stamp: region.stamp,
                    visited: progress.visited.contains(&region.id),
                    stamped: progress.stamps.contains(&region.id),
                    trust: progress.trust(region.id).slug(),
                    trust_value: progress.trust.get(&region.id).copied().unwrap_or(0.0),
                    stamp_how: region.stamp_how(),
                    stamp_have: progress.stamp_progress(region.id).0,
                    stamp_need: progress.stamp_progress(region.id).1,
                    mastered: progress.mastered.contains(&region.id),
                    quests: progress.region_quests(region.id).into(),
                })
                .collect(),
            badges: Badge::ALL
                .into_iter()
                .map(|badge| BadgeInfo::of(badge, progress.badges.contains(&badge)))
                .collect(),
            daily: progress.daily_quests().into(),
            breaks: progress.breaks,
            level: progress.level(),
            streak: progress.streak,
            best_streak: progress.best_streak,
            brushed: progress.brushed,
            cut: progress.cut,
            watered: progress.watered,
            pets: progress.pets,
            breaths: progress.breaths,
        };
        serde_json::to_string(&guide).unwrap_or_default()
    }

    /// The seven days ending on `day`, as JSON for the recap card.
    #[wasm_bindgen(js_name = recapJson)]
    pub fn recap_json(&self, day: u32) -> String {
        let recap = self.progress.recap(day);
        let card = RecapCard {
            ending: grass_core::recap::date(day),
            headline: recap.headline(),
            standing: recap.standing(),
            weekdays: recap.weekdays,
            by_day: recap.by_day,
            been: recap.been,
            facts: recap
                .facts()
                .into_iter()
                .map(|(count, label)| Fact { count, label })
                .collect(),
            earned: recap.earned(),
        };
        serde_json::to_string(&card).unwrap_or_default()
    }

    /// True if the saved text given to the constructor could not be used.
    pub fn fresh(&self) -> bool {
        self.fresh
    }

    /// The progress as JSON, ready to save.
    pub fn json(&self) -> String {
        serde_json::to_string_pretty(&self.progress).unwrap_or_default()
    }

    /// Records that the player touched grass on `day` (a day number; use local days). Returns the streak.
    #[wasm_bindgen(js_name = checkIn)]
    pub fn check_in(&mut self, day: u32) -> u32 {
        let streak = self.progress.check_in(day);
        self.news.extend(self.progress.settle().messages());
        streak
    }

    /// Marks a region as visited and as the last place seen. Returns true on a first visit.
    pub fn visit(&mut self, region: &str) -> bool {
        let first = RegionId::from_slug(region).is_some_and(|region| self.progress.visit(region));
        self.news.extend(self.progress.settle().messages());
        first
    }

    /// The region the player was in last, if any.
    #[wasm_bindgen(js_name = lastRegion)]
    pub fn last_region(&self) -> Option<String> {
        self.progress.last_region.map(|region| region.slug().to_owned())
    }

    pub fn level(&self) -> u32 {
        self.progress.level()
    }

    /// Experience earned inside the current level, and how much the level needs.
    #[wasm_bindgen(js_name = levelProgress)]
    pub fn level_progress(&self) -> Vec<u32> {
        let (have, need) = self.progress.level_progress();
        vec![
            u32::try_from(have).unwrap_or(u32::MAX),
            u32::try_from(need).unwrap_or(u32::MAX),
        ]
    }

    /// Blades brushed in total. A float, because the count outgrows 32 bits long before JavaScript
    /// numbers lose whole-number precision.
    pub fn brushed(&self) -> f64 {
        self.progress.brushed as f64
    }

    pub fn streak(&self) -> u32 {
        self.progress.streak
    }

    #[wasm_bindgen(js_name = waterUnlocked)]
    pub fn water_unlocked(&self) -> bool {
        self.progress.water_unlocked()
    }

    /// How the resident of `region` feels about the player: wary, curious, friendly or bonded.
    pub fn trust(&self, region: &str) -> String {
        RegionId::from_slug(region)
            .map_or(Trust::Wary, |region| self.progress.trust(region))
            .slug()
            .to_owned()
    }
}

/// The version of the simulation core.
#[wasm_bindgen]
pub fn version() -> String {
    grass_core::VERSION.to_owned()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LiveSky {
    weather: &'static str,
    time: &'static str,
    wind_dir: f32,
}

/// What real conditions look like in the meadow, as JSON: `{"weather", "time", "windDir"}`.
///
/// `code` is the WMO weather code, `wind_from` the bearing the wind blows from in degrees, and
/// `now`, `sunrise` and `sunset` are minutes since local midnight at the place observed.
#[wasm_bindgen(js_name = liveSky)]
pub fn live_sky(
    code: u16,
    wind_kmh: f32,
    wind_from: f32,
    now: u32,
    sunrise: u32,
    sunset: u32,
    is_day: bool,
) -> String {
    let seen = Observation {
        code,
        wind_kmh,
        wind_from,
    };
    let sky = LiveSky {
        weather: seen.weather().slug(),
        time: TimeOfDay::from_sun(now, sunrise, sunset, is_day).slug(),
        wind_dir: seen.wind_dir(),
    };
    serde_json::to_string(&sky).unwrap_or_default()
}

#[derive(Serialize)]
struct RegionInfo {
    slug: &'static str,
    label: &'static str,
    coord: &'static str,
    resident: &'static str,
    stamp: &'static str,
    /// Where the horizon sits, as a fraction of the height from the top.
    horizon: f32,
    /// Grass colours as `#rrggbb`: tips, body, base.
    grass: [String; 3],
    soil: String,
    seed: String,
    fur: String,
    upright: bool,
    tail: bool,
    spiky: bool,
    pointy: bool,
    armor: bool,
    spots: bool,
    smile: bool,
}

/// Every region, in picker order, as a JSON array: names, horizon, colours and the resident's shape.
#[wasm_bindgen(js_name = regionsJson)]
pub fn regions_json() -> String {
    let regions: Vec<RegionInfo> = REGIONS
        .iter()
        .map(|region| {
            let look = region.id.look();
            RegionInfo {
                slug: region.slug,
                label: region.label,
                coord: region.coord,
                resident: region.resident,
                stamp: region.stamp,
                horizon: region.horizon,
                grass: look.grass.map(|colour| colour.css()),
                soil: look.soil.css(),
                seed: look.seed.css(),
                fur: look.fur.css(),
                upright: look.body == Body::Upright,
                tail: look.tail,
                spiky: look.spiky,
                pointy: look.pointy,
                armor: look.armor,
                spots: look.spots,
                smile: look.smile,
            }
        })
        .collect();
    serde_json::to_string(&regions).unwrap_or_default()
}

fn pack(blades: &[Blade]) -> Vec<f32> {
    let mut out = Vec::with_capacity(blades.len() * STRIDE);
    for blade in blades {
        let ((mx, my), (tx, ty)) = (blade.mid(), blade.tip());
        let mut tag = f32::from(blade.row);
        if blade.seeded {
            tag += FLAG_SEEDED;
        }
        if blade.is_cut() {
            tag += FLAG_CUT;
        }
        out.extend_from_slice(&[blade.x, blade.y, mx, my, tx, ty, blade.width, tag]);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn meadow(region: &str) -> Meadow {
        Meadow::grow(region, 800.0, 300.0, 1, 1.0).unwrap()
    }

    #[test]
    fn a_wet_windy_evening_from_the_east_is_a_storm_at_dusk_blowing_left() {
        assert_eq!(
            live_sky(63, 52.0, 90.0, 18 * 60, 6 * 60, 18 * 60 + 20, true),
            r#"{"weather":"storm","time":"dusk","windDir":-1.0}"#
        );
    }

    #[test]
    fn slow_brushing_fills_the_calm_meter_and_the_badge_is_handed_over_once() {
        let (mut meadow, mut game) = (meadow("cape"), Game::new(""));
        let mut breaths = 0;
        for frame in 0..(32 * 60) {
            // A hand drifting back and forth at 200 units a second.
            let x = 300.0 + 100.0 * ((frame / 30) % 2) as f32;
            meadow.set_pointer(x, 250.0, 200.0, 0.0, false, "hand");
            let counts = meadow.step(1.0 / 60.0, &mut game);
            assert_eq!(counts.len(), 8);
            breaths += counts[6];
        }
        assert_eq!((breaths, game.breaths()), (1, 1.0));
        assert!(game.calm() < 0.2);
        let news = game.take_news();
        assert!(news.contains("Take a deep breath"), "{news}");
        assert!(news.contains("Badge earned: Deep breath"), "{news}");
        assert_eq!(game.take_news(), "[]");
    }

    #[test]
    fn the_recap_card_covers_the_week_ending_on_the_day_asked_for() {
        let (mut meadow, mut game) = (meadow("cape"), Game::new(""));
        game.check_in(20_797);
        for frame in 0..600 {
            let x = 200.0 + (frame % 120) as f32 * 4.0;
            meadow.set_pointer(x, 250.0, 240.0, 0.0, false, "hand");
            meadow.step(1.0 / 60.0, &mut game);
        }
        let card: serde_json::Value = serde_json::from_str(&game.recap_json(20_797)).unwrap();
        assert_eq!(card["ending"], "10 December 2026");
        assert_eq!(card["headline"], "Outside 1 day of the last 7");
        assert_eq!(card["weekdays"][6], "Thu");
        assert_eq!(
            card["been"]
                .as_array()
                .unwrap()
                .iter()
                .filter(|day| day.as_bool() == Some(true))
                .count(),
            1
        );
        assert!(card["byDay"][6].as_u64().unwrap() > 0, "{card}");
        assert_eq!(card["facts"][0]["label"], "blades brushed");
        assert!(card["standing"].as_str().unwrap().starts_with("Level 1"));
        // A week later that day has passed out of the card.
        let later: serde_json::Value = serde_json::from_str(&game.recap_json(20_804)).unwrap();
        assert_eq!(later["headline"], "No grass touched this week");
    }

    #[test]
    fn the_field_guide_lists_every_region_and_badge() {
        let mut game = Game::new(r#"{"xp":700,"trust":{"cape":0.7},"breaths":3}"#);
        game.visit("cape");
        let guide: serde_json::Value = serde_json::from_str(&game.guide_json()).unwrap();
        assert_eq!(guide["regions"].as_array().unwrap().len(), REGIONS.len());
        assert_eq!(guide["badges"].as_array().unwrap().len(), Badge::ALL.len());
        let cape = guide["regions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|region| region["slug"] == "cape")
            .unwrap();
        assert_eq!(
            (cape["visited"].as_bool(), cape["trust"].as_str()),
            (Some(true), Some("friendly"))
        );
        assert_eq!(guide["breaths"], 3);
        // Visiting with a friend already made earns that badge, and the visit hands it over.
        assert!(game.take_news().contains("Badge earned: First friend"));
        assert_eq!(cape["quests"].as_array().unwrap().len(), 5);
        assert_eq!(cape["stampHow"], "Brush 1,000 blades here in a breeze");
        assert_eq!(
            (cape["stampHave"].as_u64(), cape["stampNeed"].as_u64()),
            (Some(0), Some(1000))
        );
        assert_eq!(guide["daily"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn a_stamp_needs_the_weather_or_the_light_it_asks_for() {
        let (mut meadow, mut game) = (meadow("alps"), Game::new(""));
        assert!(!meadow.set_time("teatime"));
        let brush = |meadow: &mut Meadow, game: &mut Game, frames: u32| {
            for frame in 0..frames {
                let x = 100.0 + (frame % 120) as f32 * 5.0;
                meadow.set_pointer(x, 250.0, 300.0, 0.0, false, "hand");
                meadow.step(1.0 / 60.0, game);
            }
            game.take_news()
        };
        let by_day = brush(&mut meadow, &mut game, 600);
        assert!(!by_day.contains("Stamp earned"), "{by_day}");
        assert!(meadow.set_time("dawn"));
        let at_dawn = brush(&mut meadow, &mut game, 3600);
        assert!(at_dawn.contains("Stamp earned: Bell ringer"), "{at_dawn}");
    }

    #[test]
    fn a_break_pays_once_and_another_hosts_progress_is_folded_in() {
        let mut game = Game::new("");
        assert!(!game.take_break(f64::NAN));
        assert!(game.take_break(1_800_000_000.0));
        assert!(!game.take_break(1_800_000_000.0));
        assert!(game.take_news().contains("Badge earned: Well-timed break"));

        assert!(!game.merge("not json"));
        assert!(game.merge(r#"{"xp":900,"brushed":5000,"stamps":["iceland"]}"#));
        assert_eq!(game.brushed(), 5000.0);
        assert!(game.json().contains("iceland"));
        assert!(game.json().contains(r#""breaks": 1"#), "{}", game.json());
    }

    #[test]
    fn blades_are_packed_eight_numbers_each() {
        let meadow = meadow("cotswolds");
        let packed = meadow.blades();
        assert_eq!(packed.len(), meadow.blade_count() * STRIDE);
        assert!(packed.iter().all(|value| value.is_finite()));
        let first = &meadow.field.blades()[0];
        assert_eq!(&packed[..2], &[first.x, first.y]);
    }

    #[test]
    fn flags_ride_on_the_row_number() {
        let mut meadow = meadow("plains");
        meadow.set_pointer(200.0, 250.0, 0.0, 0.0, true, "shears");
        let events = meadow.step(1.0 / 60.0, &mut Game::new(""));
        assert!(events[1] > 0, "something should be cut");
        let packed = meadow.blades();
        let tags: Vec<f32> = packed.chunks(STRIDE).map(|blade| blade[7]).collect();
        assert_eq!(
            tags.iter().filter(|tag| **tag >= FLAG_CUT).count(),
            events[1] as usize
        );
        assert!(
            tags.iter().any(|tag| *tag % FLAG_CUT >= FLAG_SEEDED),
            "the plains have seed heads"
        );
        assert!(
            tags.iter().all(|tag| tag % FLAG_SEEDED < 9.0),
            "the row survives the flags"
        );
    }

    #[test]
    fn the_front_rows_start_after_the_resident() {
        let meadow = meadow("alps");
        let (start, packed) = (meadow.front_start(), meadow.blades());
        let row = |index: usize| packed[index * STRIDE + 7] % FLAG_SEEDED;
        assert!(start > 0 && start < meadow.blade_count());
        assert!(row(start - 1) <= 6.0 && row(start) >= 7.0);
        let resident = meadow.resident();
        assert!(
            packed[(start - 1) * STRIDE + 1] < resident[1],
            "rows behind are rooted above its feet"
        );
        assert!(
            packed[start * STRIDE + 1] > resident[1],
            "rows in front are rooted below its feet"
        );
    }

    #[test]
    fn brushing_is_recorded_in_the_game() {
        let (mut meadow, mut game) = (meadow("cape"), Game::new(""));
        assert_eq!(meadow.step(1.0 / 60.0, &mut game), vec![0; 8]);
        meadow.set_pointer(200.0, 250.0, 0.0, 0.0, false, "no-such-tool");
        let events = meadow.step(1.0 / 60.0, &mut game);
        assert!(events[0] > 0);
        assert_eq!(game.brushed(), f64::from(events[0]));
        meadow.clear_pointer();
        assert_eq!(meadow.step(1.0 / 60.0, &mut game)[0], 0);
    }

    #[test]
    fn the_resident_is_reported_and_reacts() {
        let (mut meadow, mut game) = (meadow("highveld"), Game::new(""));
        let at = meadow.resident();
        assert_eq!((at.len(), at[4]), (5, 0.0));
        meadow.set_pointer(at[0] + 20.0, at[1] - 10.0, 3000.0, 0.0, false, "hand");
        let events = meadow.step(1.0 / 60.0, &mut game);
        assert_eq!(
            (meadow.resident()[4], events[4]),
            (6.0, 1),
            "a startled meerkat hides"
        );
    }

    #[test]
    fn a_level_up_is_reported_once() {
        let (mut meadow, mut game) = (meadow("cape"), Game::new(r#"{"xp":59,"brush_carry":119}"#));
        assert!(!game.fresh() && !game.water_unlocked());
        meadow.set_pointer(200.0, 250.0, 0.0, 0.0, false, "hand");
        assert_eq!(meadow.step(1.0 / 60.0, &mut game)[5], 2);
        assert_eq!(meadow.step(1.0 / 60.0, &mut game)[5], 0);
        assert!(game.water_unlocked());
        assert_eq!(game.level(), 2);
        assert_eq!(game.level_progress()[1], 120);
    }

    #[test]
    fn progress_round_trips_through_the_same_json_as_the_terminal_app() {
        let mut game = Game::new("");
        assert!(game.fresh());
        assert!(game.visit("mara") && !game.visit("mara") && !game.visit("atlantis"));
        assert_eq!(game.check_in(100), 1);
        assert_eq!(game.check_in(101), 2);
        let again = Game::new(&game.json());
        assert!(!again.fresh());
        assert_eq!(
            (again.streak(), again.last_region().as_deref()),
            (2, Some("mara"))
        );
        assert_eq!(again.trust("mara"), "wary");
        assert_eq!(again.trust("atlantis"), "wary");
        assert!(Game::new("{ not json").fresh());
    }

    #[test]
    fn unknown_names_are_rejected() {
        assert!(Meadow::grow("atlantis", 400.0, 300.0, 1, 1.0).is_none());
        let mut meadow = meadow("alps");
        assert!(meadow.set_weather("storm"));
        assert!(meadow.wind() > 0.9);
        meadow.set_wind_dir(-1.0);
        assert!(meadow.wind() < -0.9);
        assert!(!meadow.set_weather("sharknado"));
    }

    #[test]
    fn regions_are_described_for_the_page() {
        let json = regions_json();
        let regions: Vec<serde_json::Value> = serde_json::from_str(&json).unwrap();
        assert_eq!(regions.len(), 12);
        let cotswolds = &regions[3];
        assert_eq!(cotswolds["slug"], "cotswolds");
        assert_eq!(cotswolds["resident"], "hedgehog");
        assert_eq!(cotswolds["fur"], "#8a6a4a");
        assert_eq!(cotswolds["spiky"], true);
        assert_eq!(cotswolds["grass"].as_array().unwrap().len(), 3);
        assert_eq!(regions[0]["upright"], true);
    }
}
