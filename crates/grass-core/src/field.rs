//! The meadow: every blade, the wind over it and the hand in it.

use std::f64::consts::TAU;

use crate::blade::Blade;
use crate::region::{Region, RegionId};
use crate::resident::{BEHIND_ROW, Resident};
use crate::rng::Rng;

/// The simulation advances in fixed steps, so it behaves the same at 30, 60 or 144 frames a second.
pub const TICK: f32 = 1.0 / 120.0;
/// Depth rows, from the horizon (0) to the viewer.
pub const ROWS: u8 = 9;

/// A stalled host (a hidden tab, a debugger) must not make the field replay minutes of ticks.
const MAX_CATCH_UP: f32 = 0.1;
const CUT_LEN: f32 = 0.25;
const REGROW_DELAY_TICKS: u64 = 600;
const REGROW_SECS: f32 = 3.0;
const FLAT_RECOVERY_SECS: f32 = 4.0;
const VIGOUR_FADE_SECS: f32 = 20.0;
const VIGOUR_MAX: f32 = 1.25;
const WATERED_AT: f32 = 1.1;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Tool {
    #[default]
    Hand,
    Shears,
    Water,
}

impl Tool {
    pub fn from_slug(slug: &str) -> Option<Tool> {
        match slug {
            "hand" => Some(Tool::Hand),
            "shears" => Some(Tool::Shears),
            "water" => Some(Tool::Water),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Weather {
    #[default]
    Clear,
    Breeze,
    Rain,
    Storm,
    Snow,
}

impl Weather {
    pub const ALL: [Weather; 5] = [
        Weather::Clear,
        Weather::Breeze,
        Weather::Rain,
        Weather::Storm,
        Weather::Snow,
    ];

    /// How hard the wind blows in this weather, 0.0 to 1.0.
    pub fn wind(self) -> f32 {
        match self {
            Weather::Clear => 0.12,
            Weather::Snow => 0.2,
            Weather::Rain => 0.35,
            Weather::Breeze => 0.45,
            Weather::Storm => 1.0,
        }
    }

    pub fn slug(self) -> &'static str {
        match self {
            Weather::Clear => "clear",
            Weather::Breeze => "breeze",
            Weather::Rain => "rain",
            Weather::Storm => "storm",
            Weather::Snow => "snow",
        }
    }

    pub fn from_slug(slug: &str) -> Option<Weather> {
        Weather::ALL.into_iter().find(|weather| weather.slug() == slug)
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Wind {
    /// 0.0 (still) to 1.0 (storm).
    pub strength: f32,
    /// Positive blows left to right, negative right to left.
    pub dir: f32,
}

/// Where the hand (or tool) is, in field units, and how fast it is moving in units per second.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Pointer {
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    /// Pressed, as opposed to hovering.
    pub down: bool,
    pub tool: Tool,
}

/// What happened during one call to [`Field::step`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct StepEvents {
    /// Blades the pointer newly touched.
    pub brushed: u32,
    pub cut: u32,
    pub watered: u32,
    /// Completed strokes of the resident animal.
    pub pets: u32,
    /// Times the resident was frightened.
    pub startled: u32,
    /// Fixed ticks simulated.
    pub ticks: u32,
}

#[derive(Debug, Clone)]
pub struct Field {
    region: &'static Region,
    width: f32,
    height: f32,
    blades: Vec<Blade>,
    resident: Resident,
    wind: Wind,
    weather: Weather,
    tick: u64,
    acc: f32,
}

impl Field {
    /// Grows a field for `region`. The same seed always grows the same field.
    pub fn new(region: RegionId, width: f32, height: f32, seed: u64) -> Self {
        Self::with_detail(region, width, height, seed, 1.0)
    }

    /// Like [`Field::new`], with `detail` times as many blades. A terminal draws far fewer dots than a
    /// canvas, so it asks for less.
    pub fn with_detail(region: RegionId, width: f32, height: f32, seed: u64, detail: f32) -> Self {
        let region = region.region();
        let (width, height) = (width.max(1.0), height.max(1.0));
        let detail = if detail.is_finite() {
            detail.clamp(0.05, 4.0)
        } else {
            1.0
        };
        let blades = grow(region, width, height, detail, &mut Rng::new(seed));
        let mut field = Self {
            region,
            width,
            height,
            blades,
            resident: Resident::new(region, width, height, seed),
            wind: Wind {
                strength: 0.0,
                dir: 1.0,
            },
            weather: Weather::Clear,
            tick: 0,
            acc: 0.0,
        };
        field.set_weather(Weather::Clear);
        field
    }

    pub fn region(&self) -> &'static Region {
        self.region
    }

    pub fn width(&self) -> f32 {
        self.width
    }

    pub fn height(&self) -> f32 {
        self.height
    }

    /// Every blade, ordered from the horizon to the viewer: draw them in this order.
    pub fn blades(&self) -> &[Blade] {
        &self.blades
    }

    /// The index of the first blade that stands in front of the resident.
    pub fn front_start(&self) -> usize {
        self.blades.partition_point(|blade| blade.row <= BEHIND_ROW)
    }

    /// The animal that lives here.
    pub fn resident(&self) -> &Resident {
        &self.resident
    }

    pub fn wind(&self) -> Wind {
        self.wind
    }

    pub fn weather(&self) -> Weather {
        self.weather
    }

    /// Seconds simulated so far.
    pub fn time(&self) -> f64 {
        self.tick as f64 * f64::from(TICK)
    }

    pub fn set_weather(&mut self, weather: Weather) {
        self.weather = weather;
        let floor = if self.region.gusty { 0.5 } else { 0.0 };
        self.wind.strength = weather.wind().max(floor);
    }

    pub fn set_wind_dir(&mut self, dir: f32) {
        self.wind.dir = if dir < 0.0 { -1.0 } else { 1.0 };
    }

    /// Advances the field by `dt` seconds of real time.
    pub fn step(&mut self, dt: f32, pointer: Option<Pointer>) -> StepEvents {
        let mut events = StepEvents::default();
        if dt.is_nan() || dt <= 0.0 {
            return events;
        }
        self.acc += dt.min(MAX_CATCH_UP);
        while self.acc >= TICK {
            self.acc -= TICK;
            self.advance(pointer.as_ref(), &mut events);
        }
        events
    }

    fn advance(&mut self, pointer: Option<&Pointer>, events: &mut StepEvents) {
        self.tick += 1;
        events.ticks += 1;
        // The clock is kept as a tick count and wrapped per wave, so the wind is as smooth after a
        // week of uptime as in the first second.
        let t = self.time();
        let waves = Waves {
            gust: (t * 1.3 % TAU) as f32,
            ripple: (t * 2.1 % TAU) as f32,
            idle: (t * 0.9 % TAU) as f32,
        };
        let (wind, stiffness, now) = (self.wind, self.region.stiffness, self.tick);
        for blade in &mut self.blades {
            blade.press *= 0.9;
            match pointer {
                Some(pointer) => touch(blade, pointer, now, events),
                None => blade.touched = false,
            }
            blade.flat = (blade.flat - TICK / FLAT_RECOVERY_SECS).max(0.0);
            if blade.len < 1.0 && now >= blade.regrow_at {
                blade.len = (blade.len + TICK / REGROW_SECS * blade.vigour).min(1.0);
            }
            blade.vigour += (1.0 - blade.vigour) * TICK / VIGOUR_FADE_SECS;
            let target = blade.curl
                + sway(blade, wind, &waves)
                + blade.press * 1.1
                + blade.flat * blade.flat_dir * 1.3;
            blade.integrate(target, stiffness);
        }
        self.resident.step(pointer, events);
    }
}

struct Waves {
    gust: f32,
    ripple: f32,
    idle: f32,
}

/// The lean the wind asks of a blade right now: a slow gust front that travels downwind, a faster
/// ripple on top of it, and a little idle movement so that still air is never frozen.
fn sway(blade: &Blade, wind: Wind, waves: &Waves) -> f32 {
    let gust = 0.5 + 0.5 * (blade.x * 0.006 - wind.dir * waves.gust).sin();
    let ripple = (blade.x * 0.017 - wind.dir * waves.ripple + f32::from(blade.row) * 0.7).sin();
    let idle = (waves.idle + blade.phase).sin();
    wind.strength * wind.dir * (0.2 + 0.5 * gust + 0.12 * ripple) + (0.03 + 0.05 * wind.strength) * idle
}

fn touch(blade: &mut Blade, pointer: &Pointer, now: u64, events: &mut StepEvents) {
    // Near blades are bigger on screen, so the hand reaches further among them.
    let reach = 26.0 + 44.0 * blade.depth;
    let top = blade.y - blade.length();
    let dy = if pointer.y < top {
        top - pointer.y
    } else if pointer.y > blade.y {
        pointer.y - blade.y
    } else {
        0.0
    };
    let dx = blade.x - pointer.x;
    let dist = dx.hypot(dy);
    if dist >= reach {
        blade.touched = false;
        return;
    }
    let fall = (1.0 - dist / reach).powi(2);
    // A moving hand drags the grass along with it; a still hand parts it.
    let speed = pointer.vx.abs();
    let dir = if speed > 20.0 {
        pointer.vx.signum()
    } else if dx >= 0.0 {
        1.0
    } else {
        -1.0
    };
    let push = fall * dir * (0.6 + (speed / 600.0).min(0.6));
    if push.abs() > blade.press.abs() {
        blade.press = push;
    }
    if !blade.touched {
        blade.touched = true;
        events.brushed += 1;
    }
    if !pointer.down {
        return;
    }
    match pointer.tool {
        Tool::Hand => {
            if fall > 0.25 {
                blade.flat = (blade.flat + fall * 0.06).min(1.0);
                blade.flat_dir = dir;
            }
        }
        Tool::Shears => {
            if fall > 0.3 && blade.len > CUT_LEN {
                blade.len = CUT_LEN;
                blade.regrow_at = now + REGROW_DELAY_TICKS;
                events.cut += 1;
            }
        }
        Tool::Water => {
            if fall > 0.2 {
                let before = blade.vigour;
                blade.vigour = (blade.vigour + fall * 0.02).min(VIGOUR_MAX);
                if before < WATERED_AT && blade.vigour >= WATERED_AT {
                    events.watered += 1;
                }
                // Watered grass does not wait to grow back.
                blade.regrow_at = blade.regrow_at.min(now);
            }
        }
    }
}

fn grow(region: &Region, width: f32, height: f32, detail: f32, rng: &mut Rng) -> Vec<Blade> {
    let horizon = height * region.horizon;
    let mut blades = Vec::new();
    for row in 0..ROWS {
        let depth = f32::from(row) / f32::from(ROWS - 1);
        let ground = horizon + (height - horizon) * (0.07 + 0.86 * depth.powf(1.2));
        let step = (2.6 + 3.2 * depth) / (region.density * detail);
        let mut x = rng.range(0.0, step);
        while x < width {
            let tall = (14.0 + 60.0 * depth) * region.tall * rng.range(0.7, 1.3);
            let wide = (0.7 + 2.3 * depth) * rng.range(0.7, 1.3);
            let y = ground + rng.range(-3.0, 3.0);
            let mut blade = Blade::new(x, y, tall, wide, row, depth, rng);
            blade.seeded = rng.unit() < region.seed_heads * (0.4 + 0.6 * depth);
            blades.push(blade);
            x += step * rng.range(0.6, 1.4);
        }
    }
    blades
}

#[cfg(test)]
mod tests {
    use super::*;

    const FRAME: f32 = 1.0 / 60.0;

    fn field() -> Field {
        Field::new(RegionId::Cotswolds, 400.0, 300.0, 42)
    }

    fn run(field: &mut Field, seconds: f32, pointer: Option<Pointer>) -> StepEvents {
        let mut total = StepEvents::default();
        for _ in 0..(seconds / FRAME).round() as u32 {
            let events = field.step(FRAME, pointer);
            total.brushed += events.brushed;
            total.cut += events.cut;
            total.watered += events.watered;
            total.ticks += events.ticks;
        }
        total
    }

    fn hand(tool: Tool, down: bool) -> Pointer {
        Pointer {
            x: 200.0,
            y: 250.0,
            vx: 0.0,
            vy: 0.0,
            down,
            tool,
        }
    }

    fn mean_angle(field: &Field) -> f32 {
        field.blades().iter().map(|blade| blade.angle).sum::<f32>() / field.blades().len() as f32
    }

    #[test]
    fn the_same_seed_grows_and_moves_the_same_field() {
        let (mut a, mut b) = (field(), field());
        assert_eq!(a.blades(), b.blades());
        for field in [&mut a, &mut b] {
            field.set_weather(Weather::Storm);
            run(field, 1.0, Some(hand(Tool::Hand, true)));
        }
        assert_eq!(a.blades(), b.blades());
        assert_ne!(
            a.blades(),
            Field::new(RegionId::Cotswolds, 400.0, 300.0, 43).blades()
        );
    }

    #[test]
    fn a_full_size_field_has_a_sensible_number_of_blades() {
        for region in RegionId::ALL {
            let count = Field::new(region, 1000.0, 380.0, 1).blades().len();
            assert!((800..8000).contains(&count), "{region:?}: {count}");
        }
    }

    #[test]
    fn detail_scales_the_number_of_blades() {
        let count = |detail: f32| {
            Field::with_detail(RegionId::Cape, 1000.0, 380.0, 1, detail)
                .blades()
                .len()
        };
        let full = count(1.0) as f32;
        assert!((count(0.3) as f32 / full - 0.3).abs() < 0.05);
        assert!((count(2.0) as f32 / full - 2.0).abs() < 0.2);
        assert_eq!(count(f32::NAN), count(1.0));
        assert!(count(0.0) > 0 && count(1e9) < count(1.0) * 5);
    }

    #[test]
    fn blades_are_ordered_far_to_near() {
        let field = field();
        assert!(field.blades().windows(2).all(|pair| pair[0].row <= pair[1].row));
    }

    #[test]
    fn frame_rate_does_not_change_the_result() {
        let (mut slow, mut fast) = (field(), field());
        let (mut slow_ticks, mut fast_ticks) = (0u32, 0u32);
        for _ in 0..60 {
            slow_ticks += slow.step(1.0 / 30.0, None).ticks;
        }
        for _ in 0..288 {
            fast_ticks += fast.step(1.0 / 144.0, None).ticks;
        }
        assert!(
            slow_ticks.abs_diff(fast_ticks) <= 1,
            "{slow_ticks} vs {fast_ticks}"
        );
        let drift = slow
            .blades()
            .iter()
            .zip(fast.blades())
            .map(|(a, b)| (a.angle - b.angle).abs())
            .sum::<f32>()
            / slow.blades().len() as f32;
        assert!(drift < 0.01, "{drift}");
    }

    #[test]
    fn bad_or_huge_time_steps_are_safe() {
        let mut field = field();
        assert_eq!(field.step(f32::NAN, None).ticks, 0);
        assert_eq!(field.step(-1.0, None).ticks, 0);
        assert_eq!(field.step(0.0, None).ticks, 0);
        let ticks = field.step(3600.0, None).ticks;
        assert!((11..=13).contains(&ticks), "{ticks}");
    }

    #[test]
    fn wind_bends_the_grass_downwind() {
        let mut field = field();
        field.set_weather(Weather::Storm);
        run(&mut field, 3.0, None);
        assert!(mean_angle(&field) > 0.1, "{}", mean_angle(&field));
        field.set_wind_dir(-1.0);
        run(&mut field, 3.0, None);
        assert!(mean_angle(&field) < -0.1, "{}", mean_angle(&field));
    }

    #[test]
    fn calm_grass_stays_close_to_its_resting_lean() {
        let mut field = field();
        run(&mut field, 3.0, None);
        let off = field
            .blades()
            .iter()
            .map(|blade| (blade.angle - blade.curl).abs())
            .sum::<f32>()
            / field.blades().len() as f32;
        assert!(off < 0.2, "{off}");
    }

    #[test]
    fn patagonia_is_never_calm() {
        let mut field = Field::new(RegionId::Patagonia, 400.0, 300.0, 1);
        field.set_weather(Weather::Clear);
        assert!(field.wind().strength >= 0.5);
    }

    #[test]
    fn a_resting_hand_counts_each_blade_once() {
        let mut field = field();
        let first = field.step(FRAME, Some(hand(Tool::Hand, false))).brushed;
        assert!(first > 0);
        assert_eq!(run(&mut field, 0.5, Some(hand(Tool::Hand, false))).brushed, 0);
        run(&mut field, 0.5, None);
        assert_eq!(run(&mut field, 0.5, Some(hand(Tool::Hand, false))).brushed, first);
    }

    #[test]
    fn a_hand_pushes_the_grass_away_from_it() {
        let mut field = field();
        run(&mut field, 0.5, Some(hand(Tool::Hand, false)));
        let lean = |side: f32| {
            let near: Vec<_> = field
                .blades()
                .iter()
                .filter(|blade| blade.row >= 6 && (blade.x - (200.0 + side * 20.0)).abs() < 15.0)
                .map(|blade| blade.angle - blade.curl)
                .collect();
            near.iter().sum::<f32>() / near.len() as f32
        };
        assert!(lean(1.0) > 0.1, "{}", lean(1.0));
        assert!(lean(-1.0) < -0.1, "{}", lean(-1.0));
    }

    #[test]
    fn pressing_flattens_the_grass_and_it_stands_back_up() {
        let mut field = field();
        run(&mut field, 1.0, Some(hand(Tool::Hand, true)));
        assert!(field.blades().iter().any(|blade| blade.flat > 0.5));
        run(&mut field, 6.0, None);
        assert!(field.blades().iter().all(|blade| blade.flat == 0.0));
    }

    #[test]
    fn hovering_does_not_flatten() {
        let mut field = field();
        run(&mut field, 1.0, Some(hand(Tool::Hand, false)));
        assert!(field.blades().iter().all(|blade| blade.flat == 0.0));
    }

    #[test]
    fn shears_cut_once_and_the_grass_grows_back() {
        let mut field = field();
        let cut = field.step(FRAME, Some(hand(Tool::Shears, true))).cut;
        assert!(cut > 0);
        assert_eq!(
            field.blades().iter().filter(|blade| blade.is_cut()).count(),
            cut as usize
        );
        assert_eq!(run(&mut field, 0.5, Some(hand(Tool::Shears, true))).cut, 0);
        run(&mut field, 2.0, None);
        assert!(
            field.blades().iter().any(Blade::is_cut),
            "it should not grow back straight away"
        );
        run(&mut field, 10.0, None);
        assert!(!field.blades().iter().any(Blade::is_cut));
    }

    #[test]
    fn water_perks_the_grass_up_and_speeds_regrowth() {
        let mut field = field();
        field.step(FRAME, Some(hand(Tool::Shears, true)));
        let watered = run(&mut field, 1.0, Some(hand(Tool::Water, true))).watered;
        assert!(watered > 0);
        assert!(field.blades().iter().any(|blade| blade.vigour > WATERED_AT));
        run(&mut field, 3.0, None);
        let still_cut = field.blades().iter().filter(|blade| blade.is_cut()).count();
        let mut dry = self::field();
        let cut = dry.step(FRAME, Some(hand(Tool::Shears, true))).cut as usize;
        assert!(still_cut < cut, "{still_cut} of {cut} still cut");
    }

    #[test]
    fn slugs_round_trip() {
        for weather in Weather::ALL {
            assert_eq!(Weather::from_slug(weather.slug()), Some(weather));
        }
        assert_eq!(Tool::from_slug("shears"), Some(Tool::Shears));
        assert_eq!(Tool::from_slug("flamethrower"), None);
    }
}
