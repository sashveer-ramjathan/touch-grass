//! What the player has earned. This is the state every host saves and shares.
//!
//! The core never reads a clock or a file: the host tells it which day it is and stores the JSON.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

use crate::calm::Calm;
use crate::field::StepEvents;
use crate::region::{REGIONS, RegionId};

/// Blades brushed per point of experience. One slow sweep across a wide meadow touches a few
/// hundred blades, so the first level takes a minute or so of brushing, not seconds.
const BRUSHES_PER_XP: u32 = 120;
/// A blade cut or watered counts as this many brushed: the tool has to be held to it.
const BRUSHES_PER_CUT: u32 = 8;
/// The watering can is a reward, not a starting tool.
const WATER_LEVEL: u32 = 2;
/// Stroking the animal is the slow, patient thing to do, so it pays best.
const XP_PER_PET: u64 = 6;
/// A deep breath takes half a minute of slow movement, and is what the meadow is for.
const XP_PER_BREATH: u64 = 10;
const XP_PER_BADGE: u64 = 15;
const TRUST_PER_PET: f32 = 0.04;
const TRUST_PER_FRIGHT: f32 = 0.03;

/// How the resident of a region feels about you.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Trust {
    Wary,
    Curious,
    Friendly,
    Bonded,
}

impl Trust {
    pub fn slug(self) -> &'static str {
        match self {
            Trust::Wary => "wary",
            Trust::Curious => "curious",
            Trust::Friendly => "friendly",
            Trust::Bonded => "bonded",
        }
    }
}

/// Something earned once, for good. Each is worth a little experience.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Badge {
    DeepBreath,
    FirstFriend,
    Companion,
    Globetrotter,
    WorldTour,
    WeekOutside,
    TenThousandBlades,
    Groundskeeper,
    RainMaker,
}

impl Badge {
    pub const ALL: [Badge; 9] = [
        Badge::DeepBreath,
        Badge::FirstFriend,
        Badge::Companion,
        Badge::Globetrotter,
        Badge::WorldTour,
        Badge::WeekOutside,
        Badge::TenThousandBlades,
        Badge::Groundskeeper,
        Badge::RainMaker,
    ];

    pub fn slug(self) -> &'static str {
        match self {
            Badge::DeepBreath => "deep-breath",
            Badge::FirstFriend => "first-friend",
            Badge::Companion => "companion",
            Badge::Globetrotter => "globetrotter",
            Badge::WorldTour => "world-tour",
            Badge::WeekOutside => "week-outside",
            Badge::TenThousandBlades => "ten-thousand-blades",
            Badge::Groundskeeper => "groundskeeper",
            Badge::RainMaker => "rain-maker",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Badge::DeepBreath => "Deep breath",
            Badge::FirstFriend => "First friend",
            Badge::Companion => "Companion",
            Badge::Globetrotter => "Globetrotter",
            Badge::WorldTour => "World tour",
            Badge::WeekOutside => "A week outside",
            Badge::TenThousandBlades => "Ten thousand blades",
            Badge::Groundskeeper => "Groundskeeper",
            Badge::RainMaker => "Rain maker",
        }
    }

    /// How to earn it, as shown in the field guide.
    pub fn how(self) -> &'static str {
        match self {
            Badge::DeepBreath => "Fill the calm meter by moving slowly",
            Badge::FirstFriend => "Make friends with a resident",
            Badge::Companion => "Earn a resident's complete trust",
            Badge::Globetrotter => "Visit six regions",
            Badge::WorldTour => "Visit every region",
            Badge::WeekOutside => "Touch grass seven days in a row",
            Badge::TenThousandBlades => "Brush ten thousand blades",
            Badge::Groundskeeper => "Cut two thousand blades",
            Badge::RainMaker => "Water a thousand blades",
        }
    }

    fn earned_by(self, progress: &Progress) -> bool {
        let trusted = |at_least: Trust| REGIONS.iter().any(|region| progress.trust(region.id) >= at_least);
        match self {
            Badge::DeepBreath => progress.breaths >= 1,
            Badge::FirstFriend => trusted(Trust::Friendly),
            Badge::Companion => trusted(Trust::Bonded),
            Badge::Globetrotter => progress.visited.len() >= 6,
            Badge::WorldTour => progress.visited.len() >= REGIONS.len(),
            Badge::WeekOutside => progress.best_streak >= 7,
            Badge::TenThousandBlades => progress.brushed >= 10_000,
            Badge::Groundskeeper => progress.cut >= 2_000,
            Badge::RainMaker => progress.watered >= 1_000,
        }
    }
}

/// What one step of play earned, for the host to announce.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Outcome {
    /// The new level, if the player just reached one.
    pub level: Option<u32>,
    /// The calm meter filled: a deep breath.
    pub breath: bool,
    pub badges: Vec<Badge>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Progress {
    /// Format version of the saved file.
    pub version: u32,
    pub brushed: u64,
    pub cut: u64,
    pub watered: u64,
    /// Strokes given to resident animals.
    pub pets: u64,
    pub xp: u64,
    /// Brushes not yet converted into experience.
    pub brush_carry: u32,
    pub streak: u32,
    pub best_streak: u32,
    /// The last day the player touched grass, as a day number chosen by the host.
    pub last_day: Option<u32>,
    pub trust: BTreeMap<RegionId, f32>,
    pub stamps: BTreeSet<RegionId>,
    pub visited: BTreeSet<RegionId>,
    /// Where the player was last, so that hosts can reopen there.
    pub last_region: Option<RegionId>,
    /// Times the calm meter was filled.
    pub breaths: u64,
    pub badges: BTreeSet<Badge>,
}

impl Default for Progress {
    fn default() -> Self {
        Self {
            version: 1,
            brushed: 0,
            cut: 0,
            watered: 0,
            pets: 0,
            xp: 0,
            brush_carry: 0,
            streak: 0,
            best_streak: 0,
            last_day: None,
            trust: BTreeMap::new(),
            stamps: BTreeSet::new(),
            visited: BTreeSet::new(),
            last_region: None,
            breaths: 0,
            badges: BTreeSet::new(),
        }
    }
}

/// Total experience needed to reach `level`. Level 1 is where everyone starts.
pub fn xp_for_level(level: u32) -> u64 {
    let n = u64::from(level.max(1));
    60 * (n - 1) * n / 2
}

impl Progress {
    /// Adds what one simulation step in `region` produced. Returns the new level if the player just
    /// levelled up.
    pub fn record(&mut self, region: RegionId, events: &StepEvents) -> Option<u32> {
        let before = self.level();
        self.brushed += u64::from(events.brushed);
        self.cut += u64::from(events.cut);
        self.watered += u64::from(events.watered);
        self.pets += u64::from(events.pets);
        if events.pets > 0 || events.startled > 0 {
            let change = events.pets as f32 * TRUST_PER_PET - events.startled as f32 * TRUST_PER_FRIGHT;
            self.add_trust(region, change);
        }
        let effort = self
            .brush_carry
            .saturating_add(events.brushed)
            .saturating_add((events.cut + events.watered).saturating_mul(BRUSHES_PER_CUT));
        self.brush_carry = effort % BRUSHES_PER_XP;
        self.xp += u64::from(effort / BRUSHES_PER_XP) + u64::from(events.pets) * XP_PER_PET;
        let after = self.level();
        (after > before).then_some(after)
    }

    /// One step of play: records what the step produced, moves the calm meter (the hand is moving
    /// at `speed` field units a second, or is not in the grass), and awards any badges now earned.
    pub fn play(
        &mut self,
        region: RegionId,
        events: &StepEvents,
        calm: &mut Calm,
        dt: f32,
        speed: Option<f32>,
    ) -> Outcome {
        let before = self.level();
        self.record(region, events);
        let breath = calm.step(dt, speed);
        if breath {
            self.breaths += 1;
            self.xp += XP_PER_BREATH;
        }
        let badges = self.award_badges();
        let after = self.level();
        Outcome {
            level: (after > before).then_some(after),
            breath,
            badges,
        }
    }

    /// Awards every badge that is now earned and was not held before, and returns them. Hosts call
    /// this after anything outside [`Progress::play`] that can earn one: a visit, a check-in.
    pub fn award_badges(&mut self) -> Vec<Badge> {
        let new: Vec<Badge> = Badge::ALL
            .into_iter()
            .filter(|badge| !self.badges.contains(badge) && badge.earned_by(self))
            .collect();
        for badge in &new {
            self.badges.insert(*badge);
            self.xp += XP_PER_BADGE;
        }
        new
    }

    pub fn level(&self) -> u32 {
        let mut level = 1;
        while self.xp >= xp_for_level(level + 1) {
            level += 1;
        }
        level
    }

    /// Experience earned inside the current level, and how much the level needs in total.
    pub fn level_progress(&self) -> (u64, u64) {
        let level = self.level();
        let floor = xp_for_level(level);
        (self.xp - floor, xp_for_level(level + 1) - floor)
    }

    pub fn water_unlocked(&self) -> bool {
        self.level() >= WATER_LEVEL
    }

    /// Records that the player touched grass on `day`. Returns the streak.
    ///
    /// Consecutive days extend the streak, the same day changes nothing, and a missed day (or a
    /// clock that went backwards) starts again at one.
    pub fn check_in(&mut self, day: u32) -> u32 {
        self.streak = match self.last_day {
            Some(last) if last == day => self.streak.max(1),
            Some(last) if last.checked_add(1) == Some(day) => self.streak + 1,
            _ => 1,
        };
        self.last_day = Some(day);
        self.best_streak = self.best_streak.max(self.streak);
        self.streak
    }

    /// Marks a region as seen. Returns true the first time.
    pub fn visit(&mut self, region: RegionId) -> bool {
        self.last_region = Some(region);
        self.visited.insert(region)
    }

    /// Awards the region's stamp. Returns true the first time.
    pub fn award_stamp(&mut self, region: RegionId) -> bool {
        self.stamps.insert(region)
    }

    /// Changes the resident's trust by `amount` (negative when you scare it).
    pub fn add_trust(&mut self, region: RegionId, amount: f32) -> Trust {
        if amount.is_finite() {
            let value = self.trust.entry(region).or_insert(0.0);
            *value = (*value + amount).clamp(0.0, 1.0);
        }
        self.trust(region)
    }

    pub fn trust(&self, region: RegionId) -> Trust {
        match self.trust.get(&region).copied().unwrap_or(0.0) {
            v if v >= 1.0 => Trust::Bonded,
            v if v >= 0.6 => Trust::Friendly,
            v if v >= 0.25 => Trust::Curious,
            _ => Trust::Wary,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn brushed(n: u32) -> StepEvents {
        StepEvents {
            brushed: n,
            ..StepEvents::default()
        }
    }

    #[test]
    fn a_deep_breath_is_counted_paid_for_and_earns_its_badge_once() {
        let mut progress = Progress::default();
        let mut calm = Calm::default();
        let quiet = StepEvents::default();
        let mut outcomes = Vec::new();
        // Seventy seconds of slow brushing: two breaths.
        for _ in 0..(70 * 60) {
            let outcome = progress.play(RegionId::Cape, &quiet, &mut calm, 1.0 / 60.0, Some(200.0));
            if outcome != Outcome::default() {
                outcomes.push(outcome);
            }
        }
        assert_eq!(progress.breaths, 2);
        assert_eq!(progress.xp, 2 * XP_PER_BREATH + XP_PER_BADGE);
        assert_eq!(outcomes.len(), 2);
        assert_eq!(outcomes[0].badges, vec![Badge::DeepBreath]);
        assert!(outcomes[0].breath && outcomes[1].breath);
        assert!(outcomes[1].badges.is_empty());
    }

    #[test]
    fn badges_follow_what_was_done_and_are_awarded_once() {
        let mut progress = Progress::default();
        assert!(progress.award_badges().is_empty());
        for region in RegionId::ALL.into_iter().take(6) {
            progress.visit(region);
        }
        progress.add_trust(RegionId::Cape, 0.7);
        progress.brushed = 10_000;
        for day in 1..=7 {
            progress.check_in(day);
        }
        assert_eq!(
            progress.award_badges(),
            vec![
                Badge::FirstFriend,
                Badge::Globetrotter,
                Badge::WeekOutside,
                Badge::TenThousandBlades
            ]
        );
        assert_eq!(progress.xp, 4 * XP_PER_BADGE);
        assert!(progress.award_badges().is_empty());
        // Losing the streak or the trust later does not take a badge back.
        progress.check_in(100);
        progress.add_trust(RegionId::Cape, -1.0);
        assert_eq!(progress.badges.len(), 4);
    }

    #[test]
    fn a_level_reached_through_a_breath_or_a_badge_is_reported() {
        let mut progress = Progress {
            xp: xp_for_level(2) - 1,
            ..Progress::default()
        };
        let mut calm = Calm::default();
        let levels: Vec<u32> = (0..(31 * 60))
            .filter_map(|_| {
                progress
                    .play(
                        RegionId::Cape,
                        &StepEvents::default(),
                        &mut calm,
                        1.0 / 60.0,
                        Some(200.0),
                    )
                    .level
            })
            .collect();
        assert_eq!(levels, vec![2]);
    }

    #[test]
    fn every_badge_has_its_own_slug_and_words() {
        let slugs: BTreeSet<&str> = Badge::ALL.iter().map(|badge| badge.slug()).collect();
        assert_eq!(slugs.len(), Badge::ALL.len());
        for badge in Badge::ALL {
            assert_eq!(
                serde_json::to_string(&badge).unwrap(),
                format!("\"{}\"", badge.slug())
            );
            assert!(!badge.label().is_empty() && !badge.how().is_empty());
        }
    }

    #[test]
    fn the_level_curve_gets_steeper() {
        assert_eq!(xp_for_level(1), 0);
        assert_eq!(xp_for_level(2), 60);
        assert_eq!(xp_for_level(3), 180);
        assert_eq!(xp_for_level(4), 360);
    }

    #[test]
    fn brushing_earns_experience_without_losing_the_remainder() {
        let mut progress = Progress::default();
        for _ in 0..10 {
            progress.record(RegionId::Cape, &brushed(10));
        }
        assert_eq!(
            (progress.brushed, progress.xp, progress.brush_carry),
            (100, 0, 100)
        );
        progress.record(RegionId::Cape, &brushed(BRUSHES_PER_XP - 101));
        assert_eq!((progress.xp, progress.brush_carry), (0, BRUSHES_PER_XP - 1));
        progress.record(RegionId::Cape, &brushed(1));
        assert_eq!((progress.xp, progress.brush_carry), (1, 0));
    }

    #[test]
    fn cutting_and_watering_pay_more_than_brushing_but_not_a_point_a_blade() {
        let mut progress = Progress::default();
        let work = StepEvents {
            cut: 10,
            watered: 5,
            ..StepEvents::default()
        };
        progress.record(RegionId::Cape, &work);
        assert_eq!((progress.cut, progress.watered), (10, 5));
        assert_eq!(u64::from(15 * BRUSHES_PER_CUT / BRUSHES_PER_XP), progress.xp);
        assert!(progress.xp < 15);
    }

    #[test]
    fn levelling_up_is_reported_once_and_unlocks_water() {
        let mut progress = Progress::default();
        assert!(!progress.water_unlocked());
        assert_eq!(
            progress.record(RegionId::Cape, &brushed(59 * BRUSHES_PER_XP)),
            None
        );
        assert_eq!(progress.level_progress(), (59, 60));
        assert_eq!(progress.record(RegionId::Cape, &brushed(BRUSHES_PER_XP)), Some(2));
        assert_eq!(progress.record(RegionId::Cape, &brushed(BRUSHES_PER_XP)), None);
        assert!(progress.water_unlocked());
        assert_eq!(progress.level_progress(), (1, 120));
    }

    #[test]
    fn stroking_builds_trust_and_frights_cost_it() {
        let mut progress = Progress::default();
        let region = RegionId::Cotswolds;
        let strokes = StepEvents {
            pets: 7,
            ..StepEvents::default()
        };
        progress.record(region, &strokes);
        assert_eq!((progress.pets, progress.xp), (7, 7 * XP_PER_PET));
        assert_eq!(progress.trust(region), Trust::Curious);
        let frights = StepEvents {
            startled: 2,
            ..StepEvents::default()
        };
        progress.record(region, &frights);
        assert_eq!(progress.trust(region), Trust::Wary);
        assert_eq!(progress.trust(RegionId::Cape), Trust::Wary, "trust is per region");
    }

    #[test]
    fn streaks_follow_the_calendar() {
        let mut progress = Progress::default();
        assert_eq!(progress.check_in(100), 1);
        assert_eq!(progress.check_in(100), 1);
        assert_eq!(progress.check_in(101), 2);
        assert_eq!(progress.check_in(102), 3);
        assert_eq!(progress.check_in(104), 1, "a missed day resets");
        assert_eq!(progress.check_in(103), 1, "a clock that goes backwards resets");
        assert_eq!(progress.best_streak, 3);
    }

    #[test]
    fn trust_moves_through_its_stages_and_stays_in_range() {
        let mut progress = Progress::default();
        let region = RegionId::Rottnest;
        assert_eq!(progress.trust(region), Trust::Wary);
        assert_eq!(progress.add_trust(region, 0.3), Trust::Curious);
        assert_eq!(progress.add_trust(region, 0.3), Trust::Friendly);
        assert_eq!(progress.add_trust(region, 5.0), Trust::Bonded);
        assert_eq!(progress.add_trust(region, f32::NAN), Trust::Bonded);
        assert_eq!(progress.add_trust(region, -9.0), Trust::Wary);
        assert_eq!(progress.trust(RegionId::Alps), Trust::Wary);
    }

    #[test]
    fn stamps_and_visits_are_first_time_only() {
        let mut progress = Progress::default();
        assert!(progress.visit(RegionId::Cape));
        assert_eq!(progress.last_region, Some(RegionId::Cape));
        assert!(!progress.visit(RegionId::Cape));
        assert!(progress.award_stamp(RegionId::Cape));
        assert!(!progress.award_stamp(RegionId::Cape));
    }

    #[test]
    fn it_survives_a_round_trip_through_json() {
        let mut progress = Progress::default();
        progress.record(RegionId::Cape, &brushed(1234));
        progress.check_in(20_000);
        progress.add_trust(RegionId::Highveld, 0.4);
        progress.award_stamp(RegionId::Iceland);
        progress.visit(RegionId::Mara);
        let json = serde_json::to_string(&progress).unwrap();
        assert!(json.contains("\"highveld\""), "{json}");
        assert_eq!(serde_json::from_str::<Progress>(&json).unwrap(), progress);
    }

    #[test]
    fn older_and_newer_save_files_still_load() {
        assert_eq!(
            serde_json::from_str::<Progress>("{}").unwrap(),
            Progress::default()
        );
        let newer = r#"{"version":9,"xp":70,"something_new":true}"#;
        let progress = serde_json::from_str::<Progress>(newer).unwrap();
        assert_eq!((progress.version, progress.level()), (9, 2));
    }
}
