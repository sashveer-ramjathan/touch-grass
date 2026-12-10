//! Quests: things to do in each region, and three more that change every day.
//!
//! Nothing here is stored as "quest state". Every quest is read off counters in the saved progress,
//! so a quest added later is already part-done for whoever has been playing.

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

use crate::field::Weather;
use crate::region::{RegionId, StampRule};
use crate::sky::TimeOfDay;

/// The conditions the player is standing in. Some stamps ask for a particular one.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Scene {
    pub weather: Weather,
    pub time: TimeOfDay,
}

impl StampRule {
    /// True when brushing in `scene` counts towards this stamp.
    pub fn suits(self, scene: Scene) -> bool {
        match self {
            StampRule::BrushIn(weather, _) => scene.weather == weather,
            StampRule::BrushAt(time, _) => scene.time == time,
            _ => false,
        }
    }
}

/// What the player has done in one region.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Place {
    pub brushed: u64,
    pub cut: u64,
    pub watered: u64,
    pub pets: u64,
    pub breaths: u64,
    /// Blades brushed in the weather, or at the time of day, that the region's stamp asks for.
    pub stamp_brushed: u64,
}

impl Place {
    /// How far along the region's stamp is: what has been done, and what it takes.
    pub fn stamp_progress(&self, rule: StampRule, befriended: bool) -> (u64, u64) {
        match rule {
            StampRule::BrushIn(_, n) | StampRule::BrushAt(_, n) => (self.stamp_brushed, n.into()),
            StampRule::Cut(n) => (self.cut, n.into()),
            StampRule::Water(n) => (self.watered, n.into()),
            StampRule::Breaths(n) => (self.breaths, n.into()),
            StampRule::Befriend => (u64::from(befriended), 1),
        }
    }

    /// Takes the larger of each count: counts only grow, so the larger is the later.
    pub fn merge(&mut self, other: &Place) {
        self.brushed = self.brushed.max(other.brushed);
        self.cut = self.cut.max(other.cut);
        self.watered = self.watered.max(other.watered);
        self.pets = self.pets.max(other.pets);
        self.breaths = self.breaths.max(other.breaths);
        self.stamp_brushed = self.stamp_brushed.max(other.stamp_brushed);
    }
}

/// A quest that lasts one day.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DailyQuest {
    Brush,
    Stroke,
    Breathe,
    Cut,
    Travel,
}

impl DailyQuest {
    const POOL: [DailyQuest; 5] = [
        DailyQuest::Brush,
        DailyQuest::Stroke,
        DailyQuest::Breathe,
        DailyQuest::Cut,
        DailyQuest::Travel,
    ];

    /// The three quests for `day`. Each day shares one quest with the day before.
    pub fn today(day: u32) -> [DailyQuest; 3] {
        let first = (day % 5) as usize * 2;
        std::array::from_fn(|k| Self::POOL[(first + k) % Self::POOL.len()])
    }

    pub fn need(self) -> u64 {
        match self {
            DailyQuest::Brush => 3000,
            DailyQuest::Stroke => 8,
            DailyQuest::Breathe => 2,
            DailyQuest::Cut => 200,
            DailyQuest::Travel => 2,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            DailyQuest::Brush => "Brush 3,000 blades",
            DailyQuest::Stroke => "Stroke a resident 8 times",
            DailyQuest::Breathe => "Take 2 deep breaths",
            DailyQuest::Cut => "Cut 200 blades",
            DailyQuest::Travel => "Visit 2 regions",
        }
    }
}

/// What the player has done today, for the daily quests.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Daily {
    /// The day these counts belong to.
    pub day: u32,
    pub brushed: u64,
    pub cut: u64,
    pub pets: u64,
    pub breaths: u64,
    pub visited: BTreeSet<RegionId>,
    /// Quests already finished and paid for today.
    pub done: BTreeSet<DailyQuest>,
}

impl Daily {
    pub fn have(&self, quest: DailyQuest) -> u64 {
        match quest {
            DailyQuest::Brush => self.brushed,
            DailyQuest::Stroke => self.pets,
            DailyQuest::Breathe => self.breaths,
            DailyQuest::Cut => self.cut,
            DailyQuest::Travel => self.visited.len() as u64,
        }
    }

    /// A later day replaces an earlier one; the same day keeps the larger of each count.
    pub fn merge(&mut self, other: &Daily) {
        if other.day > self.day {
            *self = other.clone();
        } else if other.day == self.day {
            self.brushed = self.brushed.max(other.brushed);
            self.cut = self.cut.max(other.cut);
            self.pets = self.pets.max(other.pets);
            self.breaths = self.breaths.max(other.breaths);
            self.visited.extend(&other.visited);
            self.done.extend(&other.done);
        }
    }
}

/// One quest as a host shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Quest {
    pub label: String,
    /// Never more than `need`.
    pub have: u64,
    pub need: u64,
    pub done: bool,
}

impl Quest {
    pub fn new(label: impl Into<String>, have: u64, need: u64) -> Quest {
        Quest {
            label: label.into(),
            have: have.min(need),
            need,
            done: have >= need,
        }
    }
}

/// 1500 as "1,500".
pub fn thousands(n: u64) -> String {
    let digits = n.to_string();
    let mut out = String::with_capacity(digits.len() + digits.len() / 3);
    for (i, digit) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(digit);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_day_has_three_different_quests_and_the_set_changes() {
        for day in 0..30 {
            let today: BTreeSet<DailyQuest> = DailyQuest::today(day).into_iter().collect();
            assert_eq!(today.len(), 3, "day {day}");
            let tomorrow: BTreeSet<DailyQuest> = DailyQuest::today(day + 1).into_iter().collect();
            assert_ne!(today, tomorrow, "day {day}");
        }
        // No day number, however large, can index outside the pool.
        assert_eq!(DailyQuest::today(u32::MAX).len(), 3);
    }

    #[test]
    fn every_quest_is_set_over_five_days() {
        let seen: BTreeSet<DailyQuest> = (0..5).flat_map(DailyQuest::today).collect();
        assert_eq!(seen.len(), DailyQuest::POOL.len());
    }

    #[test]
    fn a_quest_never_shows_more_than_it_needs() {
        let quest = Quest::new("Brush", 5000, 1500);
        assert_eq!((quest.have, quest.need, quest.done), (1500, 1500, true));
        assert!(!Quest::new("Brush", 1499, 1500).done);
    }

    #[test]
    fn merging_days_keeps_the_later_day_or_the_larger_counts() {
        let mut a = Daily {
            day: 4,
            brushed: 900,
            pets: 1,
            ..Daily::default()
        };
        let mut b = Daily {
            day: 4,
            brushed: 300,
            pets: 6,
            ..Daily::default()
        };
        b.done.insert(DailyQuest::Stroke);
        a.merge(&b);
        assert_eq!((a.brushed, a.pets), (900, 6));
        assert!(a.done.contains(&DailyQuest::Stroke));
        let tomorrow = Daily {
            day: 5,
            brushed: 2,
            ..Daily::default()
        };
        a.merge(&tomorrow);
        assert_eq!(a, tomorrow);
        a.merge(&b);
        assert_eq!(a, tomorrow, "an older day changes nothing");
    }

    #[test]
    fn numbers_get_their_commas() {
        assert_eq!(thousands(0), "0");
        assert_eq!(thousands(999), "999");
        assert_eq!(thousands(1500), "1,500");
        assert_eq!(thousands(1_234_567), "1,234,567");
    }
}
