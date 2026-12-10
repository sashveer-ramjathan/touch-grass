//! What the player has earned. This is the state every host saves and shares.
//!
//! The core never reads a clock or a file: the host tells it which day it is and stores the JSON.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

use crate::calm::Calm;
use crate::field::StepEvents;
use crate::quest::{Daily, DailyQuest, Place, Quest, Scene, thousands};
use crate::recap::{self, Day, Recap};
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
const XP_PER_STAMP: u64 = 20;
const XP_PER_DAILY: u64 = 15;
/// Finishing all five of a region's quests.
const XP_PER_MASTERY: u64 = 50;
/// Touching grass while Claude is at its limit: the break the whole thing exists for.
const XP_PER_BREAK: u64 = 25;
/// The five quests every region sets.
/// Brushing runs at about a hundred blades a second in a wide meadow, so this is a minute of it.
const QUEST_BRUSHES: u64 = 6000;
const QUEST_STROKES: u64 = 20;
const QUEST_WATERED: u64 = 200;
const TRUST_PER_PET: f32 = 0.04;
const TRUST_PER_FRIGHT: f32 = 0.03;
/// The longest a single step counts for in the day's log: a view that was asleep did not spend
/// that time in the grass.
const LONGEST_LOGGED_STEP: f32 = 0.25;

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
    FirstStamp,
    FullPassport,
    RegionMaster,
    WellTimedBreak,
}

impl Badge {
    pub const ALL: [Badge; 13] = [
        Badge::DeepBreath,
        Badge::FirstFriend,
        Badge::Companion,
        Badge::Globetrotter,
        Badge::WorldTour,
        Badge::WeekOutside,
        Badge::TenThousandBlades,
        Badge::Groundskeeper,
        Badge::RainMaker,
        Badge::FirstStamp,
        Badge::FullPassport,
        Badge::RegionMaster,
        Badge::WellTimedBreak,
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
            Badge::FirstStamp => "first-stamp",
            Badge::FullPassport => "full-passport",
            Badge::RegionMaster => "region-master",
            Badge::WellTimedBreak => "well-timed-break",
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
            Badge::FirstStamp => "First stamp",
            Badge::FullPassport => "Full passport",
            Badge::RegionMaster => "Region master",
            Badge::WellTimedBreak => "Well-timed break",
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
            Badge::FirstStamp => "Earn a region's stamp",
            Badge::FullPassport => "Earn every region's stamp",
            Badge::RegionMaster => "Finish all five quests in one region",
            Badge::WellTimedBreak => "Touch grass while Claude is at its limit",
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
            Badge::FirstStamp => !progress.stamps.is_empty(),
            Badge::FullPassport => progress.stamps.len() >= REGIONS.len(),
            Badge::RegionMaster => !progress.mastered.is_empty(),
            Badge::WellTimedBreak => progress.breaks >= 1,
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
    /// The region whose stamp was just earned.
    pub stamp: Option<RegionId>,
    /// The region whose five quests were just finished.
    pub mastered: Option<RegionId>,
    /// Daily quests just finished.
    pub dailies: Vec<DailyQuest>,
}

impl Outcome {
    /// What to tell the player, one line for each thing earned. Every host says the same words.
    pub fn messages(&self) -> Vec<String> {
        let mut lines = Vec::new();
        if self.breath {
            lines.push("Slow and steady. Take a deep breath".to_owned());
        }
        if let Some(region) = self.stamp {
            lines.push(format!("Stamp earned: {}", region.region().stamp));
        }
        if let Some(region) = self.mastered {
            lines.push(format!(
                "{} mastered: its stamp turns gold",
                region.region().label
            ));
        }
        for quest in &self.dailies {
            lines.push(format!("Daily quest done: {}", quest.label()));
        }
        for badge in &self.badges {
            lines.push(format!("Badge earned: {}", badge.label()));
        }
        match self.level {
            Some(2) => lines.push("Level 2: the watering can is yours".to_owned()),
            Some(level) => lines.push(format!("Level {level}")),
            None => {}
        }
        lines
    }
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
    /// What was done in each region, for its quests and its stamp.
    pub places: BTreeMap<RegionId, Place>,
    /// Regions whose five quests are all finished.
    pub mastered: BTreeSet<RegionId>,
    /// What was done today, for the daily quests.
    pub daily: Daily,
    /// Breaks taken while Claude was at its limit.
    pub breaks: u64,
    /// When the limit of the last such break was reached, so one limit pays once.
    pub last_limit: u64,
    /// What was done on each of the last days, for the weekly recap.
    pub days: BTreeMap<u32, Day>,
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
            places: BTreeMap::new(),
            mastered: BTreeSet::new(),
            daily: Daily::default(),
            breaks: 0,
            last_limit: 0,
            days: BTreeMap::new(),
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

    /// One step of play in a region, in the weather and light of a scene: records what the step
    /// produced, moves the calm meter (the hand is moving at a speed in field units a second, or is
    /// not in the grass), and awards whatever is now earned.
    pub fn play(
        &mut self,
        region: RegionId,
        scene: Scene,
        events: &StepEvents,
        calm: &mut Calm,
        dt: f32,
        speed: Option<f32>,
    ) -> Outcome {
        let before = self.level();
        let xp_before = self.xp;
        self.record(region, events);
        let breath = calm.step(dt, speed);
        if breath {
            self.breaths += 1;
            self.xp += XP_PER_BREATH;
        }

        let (brushed, cut, watered, pets) = (
            u64::from(events.brushed),
            u64::from(events.cut),
            u64::from(events.watered),
            u64::from(events.pets),
        );
        let rule = region.region().stamp_rule;
        let place = self.places.entry(region).or_default();
        place.brushed += brushed;
        place.cut += cut;
        place.watered += watered;
        place.pets += pets;
        place.breaths += u64::from(breath);
        if rule.suits(scene) {
            place.stamp_brushed += brushed;
        }
        self.daily.brushed += brushed;
        self.daily.cut += cut;
        self.daily.pets += pets;
        self.daily.breaths += u64::from(breath);

        let mut outcome = Outcome {
            breath,
            ..Outcome::default()
        };
        // Nothing happened, so nothing can have been earned: most steps end here.
        if breath || brushed + cut + watered + pets > 0 || events.startled > 0 {
            let (have, need) = self.stamp_progress(region);
            if have >= need && self.stamps.insert(region) {
                self.xp += XP_PER_STAMP;
                outcome.stamp = Some(region);
            }
            if self.region_quests(region).iter().all(|quest| quest.done) && self.mastered.insert(region) {
                self.xp += XP_PER_MASTERY;
                outcome.mastered = Some(region);
            }
            outcome.dailies = self.finish_dailies();
            outcome.badges = self.award_badges();
        }
        let after = self.level();
        outcome.level = (after > before).then_some(after);
        if speed.is_some() || breath || brushed + cut + watered + pets > 0 {
            let secs = if speed.is_some() { dt } else { 0.0 };
            self.log(events, secs, self.xp - xp_before, &outcome);
        }
        outcome
    }

    /// Adds to today's log, for the weekly recap: what a step produced, the seconds a hand was in
    /// the grass, and what was earned.
    fn log(&mut self, events: &StepEvents, secs: f32, xp: u64, outcome: &Outcome) {
        let day = self.days.entry(self.daily.day).or_default();
        day.brushed += u64::from(events.brushed);
        day.cut += u64::from(events.cut);
        day.watered += u64::from(events.watered);
        day.pets += u64::from(events.pets);
        day.breaths += u64::from(outcome.breath);
        if secs.is_finite() {
            day.secs += secs.clamp(0.0, LONGEST_LOGGED_STEP);
        }
        day.xp += xp;
        day.quests += outcome.dailies.len() as u32;
        day.stamps.extend(outcome.stamp);
        day.badges.extend(&outcome.badges);
    }

    /// The seven days ending on `today`, summed up for a recap card.
    pub fn recap(&self, today: u32) -> Recap {
        Recap::of(&self.days, today, self.level(), self.streak)
    }

    /// Awards whatever is earned by something outside [`Progress::play`]: a visit, a check-in or a
    /// break. Hosts call this after any of those and announce the result.
    pub fn settle(&mut self) -> Outcome {
        let before = self.level();
        let xp_before = self.xp;
        let mut outcome = Outcome {
            dailies: self.finish_dailies(),
            badges: self.award_badges(),
            ..Outcome::default()
        };
        let after = self.level();
        outcome.level = (after > before).then_some(after);
        if self.xp > xp_before {
            self.log(&StepEvents::default(), 0.0, self.xp - xp_before, &outcome);
        }
        outcome
    }

    fn finish_dailies(&mut self) -> Vec<DailyQuest> {
        let new: Vec<DailyQuest> = DailyQuest::today(self.daily.day)
            .into_iter()
            .filter(|quest| !self.daily.done.contains(quest) && self.daily.have(*quest) >= quest.need())
            .collect();
        for quest in &new {
            self.daily.done.insert(*quest);
            self.xp += XP_PER_DAILY;
        }
        new
    }

    /// How far along the stamp of a region is: what has been done, and what it takes.
    pub fn stamp_progress(&self, region: RegionId) -> (u64, u64) {
        let place = self.places.get(&region).copied().unwrap_or_default();
        place.stamp_progress(region.region().stamp_rule, self.trust(region) >= Trust::Friendly)
    }

    /// The five quests of a region. Finishing them all masters it.
    pub fn region_quests(&self, region: RegionId) -> [Quest; 5] {
        let data = region.region();
        let place = self.places.get(&region).copied().unwrap_or_default();
        let (stamp_have, stamp_need) = self.stamp_progress(region);
        [
            Quest::new(
                format!("Brush {} blades here", thousands(QUEST_BRUSHES)),
                place.brushed,
                QUEST_BRUSHES,
            ),
            Quest::new(
                format!("Stroke the {} {QUEST_STROKES} times", data.resident),
                place.pets,
                QUEST_STROKES,
            ),
            Quest::new(
                format!("Get the {} curious about you", data.resident),
                u64::from(self.trust(region) >= Trust::Curious),
                1,
            ),
            // A stamp once earned stays earned, whatever happens to the counts behind it.
            Quest::new(
                format!("Earn the stamp: {}", data.stamp),
                if self.stamps.contains(&region) {
                    stamp_need
                } else {
                    stamp_have
                },
                stamp_need,
            ),
            Quest::new(
                format!("Water {QUEST_WATERED} blades here"),
                place.watered,
                QUEST_WATERED,
            ),
        ]
    }

    /// Today's three quests.
    pub fn daily_quests(&self) -> [Quest; 3] {
        DailyQuest::today(self.daily.day).map(|quest| {
            let have = if self.daily.done.contains(&quest) {
                quest.need()
            } else {
                self.daily.have(quest)
            };
            Quest::new(quest.label(), have, quest.need())
        })
    }

    /// Records a break taken while Claude was at its limit. The limit is named by when it was
    /// reached, so one limit pays once however many hosts are open. Returns true if it paid.
    pub fn take_break(&mut self, limit: u64) -> bool {
        if limit <= self.last_limit {
            return false;
        }
        self.last_limit = limit;
        self.breaks += 1;
        self.xp += XP_PER_BREAK;
        self.days.entry(self.daily.day).or_default().xp += XP_PER_BREAK;
        true
    }

    /// Folds in progress saved by another host since this one last read the file, so that two
    /// open at once do not overwrite each other. Counts only ever grow, so the larger of each is
    /// the later; sets are joined. What both earned separately in the same minutes is counted
    /// once, not twice.
    pub fn merge(&mut self, other: &Progress) {
        if (other.xp, other.brush_carry) > (self.xp, self.brush_carry) {
            (self.xp, self.brush_carry) = (other.xp, other.brush_carry);
        }
        self.brushed = self.brushed.max(other.brushed);
        self.cut = self.cut.max(other.cut);
        self.watered = self.watered.max(other.watered);
        self.pets = self.pets.max(other.pets);
        self.breaths = self.breaths.max(other.breaths);
        self.breaks = self.breaks.max(other.breaks);
        self.last_limit = self.last_limit.max(other.last_limit);
        match self.last_day.cmp(&other.last_day) {
            std::cmp::Ordering::Less => (self.last_day, self.streak) = (other.last_day, other.streak),
            std::cmp::Ordering::Equal => self.streak = self.streak.max(other.streak),
            std::cmp::Ordering::Greater => {}
        }
        self.best_streak = self.best_streak.max(other.best_streak).max(self.streak);
        for (region, trust) in &other.trust {
            let mine = self.trust.entry(*region).or_insert(0.0);
            *mine = mine.max(*trust);
        }
        for (region, place) in &other.places {
            self.places.entry(*region).or_default().merge(place);
        }
        self.stamps.extend(&other.stamps);
        self.visited.extend(&other.visited);
        self.mastered.extend(&other.mastered);
        self.badges.extend(&other.badges);
        self.daily.merge(&other.daily);
        recap::merge(&mut self.days, &other.days);
        self.last_region = self.last_region.or(other.last_region);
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
        if self.daily.day != day {
            self.daily = Daily {
                day,
                // The player is somewhere already: that is the first region of the day.
                visited: self.last_region.into_iter().collect(),
                ..Daily::default()
            };
        }
        // Being here is what makes a day count, in the streak and in the week's recap alike.
        self.days.entry(day).or_default();
        recap::trim(&mut self.days, day);
        self.last_day = Some(day);
        self.best_streak = self.best_streak.max(self.streak);
        self.streak
    }

    /// Marks a region as seen. Returns true the first time.
    pub fn visit(&mut self, region: RegionId) -> bool {
        self.last_region = Some(region);
        self.daily.visited.insert(region);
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
    use crate::field::Weather;
    use crate::sky::TimeOfDay;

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
            let outcome = progress.play(
                RegionId::Cape,
                Scene::default(),
                &quiet,
                &mut calm,
                1.0 / 60.0,
                Some(200.0),
            );
            if outcome != Outcome::default() {
                outcomes.push(outcome);
            }
        }
        assert_eq!(progress.breaths, 2);
        // Two breaths is also one of the quests set for day 0.
        assert_eq!(progress.xp, 2 * XP_PER_BREATH + XP_PER_BADGE + XP_PER_DAILY);
        assert_eq!(outcomes[1].dailies, vec![DailyQuest::Breathe]);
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
                        Scene::default(),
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

    /// One step in which nothing moves the calm meter.
    fn step(progress: &mut Progress, region: RegionId, scene: Scene, events: StepEvents) -> Outcome {
        progress.play(region, scene, &events, &mut Calm::default(), 1.0 / 60.0, None)
    }

    fn in_weather(weather: Weather) -> Scene {
        Scene {
            weather,
            ..Scene::default()
        }
    }

    #[test]
    fn a_stamp_is_earned_by_what_its_region_asks_for_and_only_once() {
        let mut progress = Progress::default();
        let storm = in_weather(Weather::Storm);
        // Brushing the Highveld in clear weather does not call the storm.
        let outcome = step(&mut progress, RegionId::Highveld, Scene::default(), brushed(500));
        assert_eq!(outcome.stamp, None);
        assert_eq!(progress.stamp_progress(RegionId::Highveld), (0, 1000));
        // Nor does a storm somewhere else.
        step(&mut progress, RegionId::Cape, storm, brushed(500));
        assert_eq!(progress.stamp_progress(RegionId::Highveld), (0, 1000));

        assert_eq!(
            step(&mut progress, RegionId::Highveld, storm, brushed(999)).stamp,
            None
        );
        let xp = progress.xp;
        let outcome = step(&mut progress, RegionId::Highveld, storm, brushed(1));
        assert_eq!(outcome.stamp, Some(RegionId::Highveld));
        assert_eq!(outcome.badges, vec![Badge::FirstStamp]);
        assert_eq!(progress.xp, xp + XP_PER_STAMP + XP_PER_BADGE);
        assert!(
            outcome
                .messages()
                .contains(&"Stamp earned: Storm caller".to_owned()),
            "{:?}",
            outcome.messages()
        );
        assert_eq!(
            step(&mut progress, RegionId::Highveld, storm, brushed(500)).stamp,
            None
        );
    }

    #[test]
    fn stamps_can_ask_for_a_time_of_day_a_tool_a_breath_or_a_friend() {
        let mut progress = Progress::default();
        let dawn = Scene {
            time: TimeOfDay::Dawn,
            ..Scene::default()
        };
        assert_eq!(
            step(&mut progress, RegionId::Alps, Scene::default(), brushed(500)).stamp,
            None
        );
        assert_eq!(
            step(&mut progress, RegionId::Alps, dawn, brushed(1000)).stamp,
            Some(RegionId::Alps)
        );

        let cut = StepEvents {
            cut: 300,
            ..StepEvents::default()
        };
        assert_eq!(
            step(&mut progress, RegionId::Plains, Scene::default(), cut).stamp,
            Some(RegionId::Plains)
        );

        let stroke = StepEvents {
            pets: 1,
            ..StepEvents::default()
        };
        let stamps: Vec<bool> = (0..17)
            .map(|_| {
                step(&mut progress, RegionId::Mongolia, Scene::default(), stroke)
                    .stamp
                    .is_some()
            })
            .collect();
        assert_eq!(stamps.iter().filter(|earned| **earned).count(), 1);
        assert!(
            stamps[14] || stamps[15],
            "about fifteen strokes make a friend: {stamps:?}"
        );

        // A deep breath in the Cotswolds: half a minute of slow movement there.
        let mut calm = Calm::default();
        let earned = (0..(31 * 60)).any(|_| {
            progress
                .play(
                    RegionId::Cotswolds,
                    Scene::default(),
                    &StepEvents::default(),
                    &mut calm,
                    1.0 / 60.0,
                    Some(200.0),
                )
                .stamp
                .is_some()
        });
        assert!(earned);
    }

    #[test]
    fn finishing_all_five_quests_masters_a_region_once() {
        let mut progress = Progress::default();
        let region = RegionId::Mara;
        let before: Vec<bool> = progress
            .region_quests(region)
            .iter()
            .map(|quest| quest.done)
            .collect();
        assert_eq!(before, vec![false; 5]);

        let busy = StepEvents {
            brushed: 6000,
            watered: 200,
            pets: 20,
            ..StepEvents::default()
        };
        let xp = progress.xp;
        let outcome = step(&mut progress, region, Scene::default(), busy);
        assert_eq!(
            outcome.stamp,
            Some(region),
            "watering 150 blades is the Mara's stamp"
        );
        assert_eq!(outcome.mastered, Some(region));
        assert!(progress.region_quests(region).iter().all(|quest| quest.done));
        assert!(outcome.badges.contains(&Badge::RegionMaster));
        assert!(progress.xp >= xp + XP_PER_MASTERY + XP_PER_STAMP);
        assert!(
            outcome
                .messages()
                .contains(&"Maasai Mara, Kenya mastered: its stamp turns gold".to_owned())
        );
        assert_eq!(step(&mut progress, region, Scene::default(), busy).mastered, None);
        // Another region starts from nothing.
        assert!(
            progress
                .region_quests(RegionId::Cape)
                .iter()
                .all(|quest| !quest.done)
        );
    }

    #[test]
    fn daily_quests_pay_once_and_start_again_the_next_day() {
        let mut progress = Progress::default();
        progress.visit(RegionId::Cape);
        progress.check_in(10);
        // Day 10 sets brushing, stroking and two deep breaths.
        assert_eq!(
            DailyQuest::today(10),
            [DailyQuest::Brush, DailyQuest::Stroke, DailyQuest::Breathe]
        );
        let outcome = step(&mut progress, RegionId::Cape, Scene::default(), brushed(3000));
        assert_eq!(outcome.dailies, vec![DailyQuest::Brush]);
        assert_eq!(outcome.messages(), vec!["Daily quest done: Brush 3,000 blades"]);
        assert!(
            step(&mut progress, RegionId::Cape, Scene::default(), brushed(3000))
                .dailies
                .is_empty()
        );
        assert_eq!(
            progress.daily_quests().map(|quest| (quest.have, quest.done)),
            [(3000, true), (0, false), (0, false)]
        );

        progress.check_in(10);
        assert!(
            progress.daily.done.contains(&DailyQuest::Brush),
            "the same day keeps its counts"
        );
        progress.check_in(11);
        assert!(progress.daily.done.is_empty());
        assert_eq!(progress.daily.brushed, 0);
        // Where you already are is the day's first region; one more finishes the travel quest.
        assert!(DailyQuest::today(11).contains(&DailyQuest::Travel));
        assert!(progress.settle().dailies.is_empty());
        progress.visit(RegionId::Iceland);
        assert_eq!(progress.settle().dailies, vec![DailyQuest::Travel]);
        assert!(progress.settle().dailies.is_empty());
    }

    #[test]
    fn a_break_during_a_limit_pays_once_for_each_limit() {
        let mut progress = Progress::default();
        assert!(progress.take_break(1_800_000_000));
        assert!(!progress.take_break(1_800_000_000), "the same limit again");
        assert!(!progress.take_break(1_700_000_000), "an older limit");
        assert_eq!((progress.breaks, progress.xp), (1, XP_PER_BREAK));
        assert_eq!(progress.settle().badges, vec![Badge::WellTimedBreak]);
        assert!(progress.take_break(1_800_020_000));
        assert_eq!(progress.breaks, 2);
    }

    #[test]
    fn merging_keeps_what_either_host_earned() {
        let mut here = Progress::default();
        here.visit(RegionId::Cape);
        here.check_in(20);
        step(
            &mut here,
            RegionId::Cape,
            in_weather(Weather::Breeze),
            brushed(1200),
        );
        here.add_trust(RegionId::Cape, 0.3);

        let mut there = Progress::default();
        there.visit(RegionId::Iceland);
        there.check_in(19);
        there.check_in(20);
        there.check_in(21);
        step(
            &mut there,
            RegionId::Iceland,
            in_weather(Weather::Snow),
            brushed(1000),
        );
        there.take_break(5);
        there.settle();

        let mut merged = here.clone();
        merged.merge(&there);
        assert_eq!(merged.brushed, 1200);
        assert_eq!(
            (merged.last_day, merged.streak, merged.best_streak),
            (Some(21), 3, 3)
        );
        assert!(merged.stamps.contains(&RegionId::Cape) && merged.stamps.contains(&RegionId::Iceland));
        assert_eq!(merged.visited.len(), 2);
        assert_eq!(merged.trust(RegionId::Cape), Trust::Curious);
        assert_eq!(merged.places[&RegionId::Iceland].stamp_brushed, 1000);
        assert_eq!(
            merged.last_region,
            Some(RegionId::Cape),
            "this host stays where it is"
        );
        assert_eq!(merged.daily.day, 21, "the later day's quests");
        assert_eq!(merged.xp, here.xp.max(there.xp));
        assert!(merged.badges.contains(&Badge::WellTimedBreak));

        // Merging the same thing again, or itself, changes nothing.
        let once = merged.clone();
        merged.merge(&there);
        merged.merge(&once);
        assert_eq!(merged, once);
        // And it does not matter much who merges whom: only where each one is standing differs.
        let mut other_way = there.clone();
        other_way.merge(&here);
        other_way.last_region = merged.last_region;
        assert_eq!(other_way, merged);
    }

    #[test]
    fn nothing_is_earned_twice_by_merging_a_save_into_itself() {
        let mut progress = Progress::default();
        step(&mut progress, RegionId::Plains, Scene::default(), brushed(5000));
        let saved: Progress = serde_json::from_str(&serde_json::to_string(&progress).unwrap()).unwrap();
        progress.merge(&saved);
        assert_eq!(progress, saved);
    }

    #[test]
    fn each_day_keeps_its_own_log_for_the_recap() {
        let mut progress = Progress::default();
        progress.visit(RegionId::Cotswolds);
        progress.check_in(300);
        let mut calm = Calm::default();
        // Monday: a slow half minute, which is a deep breath (and its stamp here), and some brushing.
        let mut outcomes = Vec::new();
        for _ in 0..(31 * 60) {
            outcomes.push(progress.play(
                RegionId::Cotswolds,
                Scene::default(),
                &brushed(2),
                &mut calm,
                1.0 / 60.0,
                Some(200.0),
            ));
        }
        assert!(outcomes.iter().any(|outcome| outcome.breath));
        let monday = progress.days[&300].clone();
        assert_eq!(monday.brushed, 2 * 31 * 60);
        assert_eq!(monday.breaths, 1);
        assert!((monday.secs - 31.0).abs() < 0.1, "{}", monday.secs);
        assert_eq!(monday.xp, progress.xp, "everything so far was earned today");
        assert!(monday.stamps.contains(&RegionId::Cotswolds));
        assert!(monday.badges.contains(&Badge::DeepBreath) && monday.badges.contains(&Badge::FirstStamp));
        assert_eq!(u64::from(monday.quests), progress.daily.done.len() as u64);

        // Tuesday: only a look. A hand that is not in the grass spends no time there, and a step
        // that slept for a minute counts as a quarter of a second.
        progress.check_in(301);
        step(
            &mut progress,
            RegionId::Cotswolds,
            Scene::default(),
            StepEvents::default(),
        );
        progress.play(
            RegionId::Cotswolds,
            Scene::default(),
            &StepEvents::default(),
            &mut calm,
            60.0,
            Some(2000.0),
        );
        assert_eq!(progress.days[&300], monday, "yesterday is closed");
        assert_eq!(progress.days[&301].secs, 0.25);

        let recap = progress.recap(301);
        assert_eq!(recap.days_out, 2);
        assert_eq!(recap.by_day[5..], [2 * 31 * 60, 0]);
        assert_eq!(recap.breaths, 1);
        assert_eq!((recap.level, recap.streak), (progress.level(), 2));

        // A fortnight on, the old days are dropped and the week is empty but for today.
        progress.check_in(320);
        assert_eq!(progress.days.keys().copied().collect::<Vec<_>>(), vec![320]);
        assert_eq!(progress.recap(320).days_out, 1);
    }

    #[test]
    fn a_break_and_what_a_visit_earns_are_logged_too() {
        let mut progress = Progress::default();
        progress.check_in(40);
        assert!(progress.take_break(1_800_000_000));
        let outcome = progress.settle();
        assert_eq!(outcome.badges, vec![Badge::WellTimedBreak]);
        let today = &progress.days[&40];
        assert_eq!(today.xp, progress.xp);
        assert!(today.badges.contains(&Badge::WellTimedBreak));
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
