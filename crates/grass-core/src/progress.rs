//! What the player has earned. This is the state every host saves and shares.
//!
//! The core never reads a clock or a file: the host tells it which day it is and stores the JSON.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

use crate::field::StepEvents;
use crate::region::RegionId;

/// Blades brushed per point of experience. One slow sweep across a wide meadow touches a few
/// hundred blades, so the first level takes a minute or so of brushing, not seconds.
const BRUSHES_PER_XP: u32 = 120;
/// A blade cut or watered counts as this many brushed: the tool has to be held to it.
const BRUSHES_PER_CUT: u32 = 8;
/// The watering can is a reward, not a starting tool.
const WATER_LEVEL: u32 = 2;
/// Stroking the animal is the slow, patient thing to do, so it pays best.
const XP_PER_PET: u64 = 6;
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
