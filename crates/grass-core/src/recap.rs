//! The week in review: what was done on each of the last days, and the summary hosts show as a
//! recap card.
//!
//! Totals in the saved progress say how much, not when. This keeps a short log by day beside them,
//! so that a host can say what this week looked like.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

use crate::progress::Badge;
use crate::quest::thousands;
use crate::region::RegionId;

/// Days of history kept. A recap shows seven; the rest is slack for a clock that jumps.
pub const KEPT_DAYS: u32 = 14;
/// Days in a recap.
pub const RECAP_DAYS: usize = 7;

/// What was done on one day.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Day {
    pub brushed: u64,
    pub cut: u64,
    pub watered: u64,
    pub pets: u64,
    pub breaths: u64,
    /// Seconds spent with a hand in the grass.
    pub secs: f32,
    /// Experience earned.
    pub xp: u64,
    /// Daily quests finished.
    pub quests: u32,
    pub stamps: BTreeSet<RegionId>,
    pub badges: BTreeSet<Badge>,
}

impl Day {
    /// The same day as another host saw it: the larger of each count, and everything either earned.
    pub fn merge(&mut self, other: &Day) {
        self.brushed = self.brushed.max(other.brushed);
        self.cut = self.cut.max(other.cut);
        self.watered = self.watered.max(other.watered);
        self.pets = self.pets.max(other.pets);
        self.breaths = self.breaths.max(other.breaths);
        self.secs = self.secs.max(other.secs);
        self.xp = self.xp.max(other.xp);
        self.quests = self.quests.max(other.quests);
        self.stamps.extend(&other.stamps);
        self.badges.extend(&other.badges);
    }
}

/// Drops days too far from `today` to matter, in either direction: a clock that was wrong for a
/// while should not leave days behind for good.
pub fn trim(days: &mut BTreeMap<u32, Day>, today: u32) {
    days.retain(|day, _| day.abs_diff(today) < KEPT_DAYS);
}

/// Folds another host's log into this one, then keeps the days nearest the latest.
pub fn merge(days: &mut BTreeMap<u32, Day>, other: &BTreeMap<u32, Day>) {
    for (day, theirs) in other {
        days.entry(*day).or_default().merge(theirs);
    }
    if let Some(latest) = days.keys().next_back().copied() {
        trim(days, latest);
    }
}

/// The name of a weekday, for a day counted from 1 January 1970 (a Thursday).
pub fn weekday(day: u32) -> &'static str {
    ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"][(day % 7) as usize]
}

/// A day counted from 1 January 1970 as a date, like "10 December 2026".
pub fn date(day: u32) -> String {
    const MONTHS: [&str; 12] = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];
    // Days to a civil date, counting years from 1 March so that the leap day comes last.
    let z = i64::from(day) + 719_468;
    let era = z.div_euclid(146_097);
    let day_of_era = z.rem_euclid(146_097);
    let year_of_era = (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let shifted_month = (5 * day_of_year + 2) / 153;
    let day_of_month = day_of_year - (153 * shifted_month + 2) / 5 + 1;
    let month = if shifted_month < 10 {
        shifted_month + 3
    } else {
        shifted_month - 9
    };
    let year = year_of_era + era * 400 + i64::from(month <= 2);
    format!("{day_of_month} {} {year}", MONTHS[(month - 1) as usize])
}

/// The seven days ending today, summed up.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Recap {
    /// The last day covered, as the day number the host uses.
    pub to: u32,
    /// The weekday of each day, oldest first. The last is today.
    pub weekdays: [&'static str; RECAP_DAYS],
    /// Blades brushed on each day, oldest first.
    pub by_day: [u64; RECAP_DAYS],
    /// Whether the player was in the meadow on each day, oldest first.
    pub been: [bool; RECAP_DAYS],
    pub days_out: u32,
    pub brushed: u64,
    pub cut: u64,
    pub watered: u64,
    pub pets: u64,
    pub breaths: u64,
    /// Whole minutes with a hand in the grass.
    pub minutes: u32,
    pub xp: u64,
    pub quests: u32,
    pub stamps: Vec<RegionId>,
    pub badges: Vec<Badge>,
    pub level: u32,
    pub streak: u32,
}

impl Recap {
    /// Sums up the seven days ending on `today` from the log. The level and streak are the
    /// player's now.
    pub fn of(days: &BTreeMap<u32, Day>, today: u32, level: u32, streak: u32) -> Recap {
        let mut recap = Recap {
            to: today,
            weekdays: [""; RECAP_DAYS],
            by_day: [0; RECAP_DAYS],
            been: [false; RECAP_DAYS],
            days_out: 0,
            brushed: 0,
            cut: 0,
            watered: 0,
            pets: 0,
            breaths: 0,
            minutes: 0,
            xp: 0,
            quests: 0,
            stamps: Vec::new(),
            badges: Vec::new(),
            level,
            streak,
        };
        let mut secs = 0.0_f32;
        for slot in 0..RECAP_DAYS {
            let back = (RECAP_DAYS - 1 - slot) as u32;
            recap.weekdays[slot] = weekday(today.wrapping_sub(back));
            // Before day 0 there is nothing: only a clock set to 1970 gets here.
            let Some(day) = today.checked_sub(back).and_then(|day| days.get(&day)) else {
                continue;
            };
            recap.by_day[slot] = day.brushed;
            recap.been[slot] = true;
            recap.days_out += 1;
            recap.brushed += day.brushed;
            recap.cut += day.cut;
            recap.watered += day.watered;
            recap.pets += day.pets;
            recap.breaths += day.breaths;
            recap.xp += day.xp;
            recap.quests += day.quests;
            secs += day.secs.max(0.0);
            recap.stamps.extend(&day.stamps);
            recap.badges.extend(&day.badges);
        }
        recap.minutes = (secs / 60.0) as u32;
        recap.stamps.sort();
        recap.stamps.dedup();
        recap.badges.sort();
        recap.badges.dedup();
        recap
    }

    /// The line the card leads with.
    pub fn headline(&self) -> String {
        match self.days_out {
            0 => "No grass touched this week".to_owned(),
            1 => "Outside 1 day of the last 7".to_owned(),
            days => format!("Outside {days} days of the last 7"),
        }
    }

    /// What was done, as short facts: a count and what it counts. Only what happened is listed.
    pub fn facts(&self) -> Vec<(String, &'static str)> {
        let mut facts = Vec::new();
        let mut add = |count: u64, one: &'static str, many: &'static str| {
            if count > 0 {
                facts.push((thousands(count), if count == 1 { one } else { many }));
            }
        };
        add(self.brushed, "blade brushed", "blades brushed");
        add(
            u64::from(self.minutes),
            "minute in the grass",
            "minutes in the grass",
        );
        add(self.pets, "stroke for the animals", "strokes for the animals");
        add(self.breaths, "deep breath", "deep breaths");
        add(self.cut, "blade cut", "blades cut");
        add(self.watered, "blade watered", "blades watered");
        add(u64::from(self.quests), "daily quest done", "daily quests done");
        facts
    }

    /// What was earned, one line each.
    pub fn earned(&self) -> Vec<String> {
        let mut lines: Vec<String> = Vec::new();
        if !self.stamps.is_empty() {
            // By the stamp's own name: region names have commas in them.
            let names: Vec<&str> = self.stamps.iter().map(|region| region.region().stamp).collect();
            lines.push(format!(
                "{}: {}",
                if names.len() == 1 { "Stamp" } else { "Stamps" },
                names.join(", ")
            ));
        }
        if !self.badges.is_empty() {
            let names: Vec<&str> = self.badges.iter().map(|badge| badge.label()).collect();
            lines.push(format!(
                "{}: {}",
                if names.len() == 1 { "Badge" } else { "Badges" },
                names.join(", ")
            ));
        }
        lines
    }

    /// Where the player stands now.
    pub fn standing(&self) -> String {
        match self.streak {
            0 => format!("Level {}", self.level),
            1 => format!("Level {} · 1 day streak", self.level),
            days => format!("Level {} · {days} day streak", self.level),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(brushed: u64, secs: f32) -> Day {
        Day {
            brushed,
            secs,
            ..Day::default()
        }
    }

    #[test]
    fn a_recap_sums_the_seven_days_ending_today_and_no_others() {
        let mut days = BTreeMap::new();
        days.insert(93, day(9_999, 600.0)); // eight days back: not this week
        days.insert(94, day(1_000, 90.0));
        days.insert(97, day(250, 45.0));
        days.insert(100, day(40, 30.0));
        days.insert(101, day(7_777, 600.0)); // tomorrow, by a clock that was wrong
        let recap = Recap::of(&days, 100, 3, 2);

        assert_eq!(recap.by_day, [1_000, 0, 0, 250, 0, 0, 40]);
        assert_eq!(recap.been, [true, false, false, true, false, false, true]);
        assert_eq!(recap.days_out, 3);
        assert_eq!(recap.brushed, 1_290);
        assert_eq!(recap.minutes, 2, "165 seconds is two whole minutes");
        assert_eq!(recap.headline(), "Outside 3 days of the last 7");
        assert_eq!(recap.standing(), "Level 3 · 2 day streak");
        assert_eq!(
            recap.facts(),
            vec![
                ("1,290".to_owned(), "blades brushed"),
                ("2".to_owned(), "minutes in the grass")
            ]
        );
    }

    #[test]
    fn weekdays_follow_the_calendar() {
        // 1 January 1970 was a Thursday; day 20,797 is 10 December 2026, also a Thursday.
        assert_eq!(weekday(0), "Thu");
        assert_eq!(weekday(4), "Mon");
        assert_eq!(weekday(20_797), "Thu");
        let recap = Recap::of(&BTreeMap::new(), 20_797, 1, 0);
        assert_eq!(recap.weekdays, ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]);
        assert_eq!(recap.headline(), "No grass touched this week");
        assert_eq!(recap.standing(), "Level 1");
        assert!(recap.facts().is_empty() && recap.earned().is_empty());
    }

    #[test]
    fn dates_follow_the_calendar() {
        assert_eq!(date(0), "1 January 1970");
        assert_eq!(date(59), "1 March 1970");
        assert_eq!(date(11_016), "29 February 2000");
        assert_eq!(date(11_017), "1 March 2000");
        assert_eq!(date(20_453), "31 December 2025");
        assert_eq!(date(20_797), "10 December 2026");
    }

    #[test]
    fn what_was_earned_is_named_once_however_many_days_list_it() {
        let earned = Day {
            stamps: [RegionId::Alps, RegionId::Cape].into(),
            badges: [Badge::DeepBreath].into(),
            pets: 1,
            ..Day::default()
        };
        let mut days = BTreeMap::new();
        days.insert(10, earned.clone());
        days.insert(11, earned);
        let recap = Recap::of(&days, 11, 2, 1);
        assert_eq!(recap.stamps.len(), 2);
        assert_eq!(recap.earned().len(), 2);
        assert!(recap.earned()[0].starts_with("Stamps: "));
        assert!(recap.earned()[1].starts_with("Badge: "));
        assert_eq!(recap.facts(), vec![("2".to_owned(), "strokes for the animals")]);
        assert_eq!(recap.standing(), "Level 2 · 1 day streak");
    }

    #[test]
    fn a_recap_in_the_first_week_of_1970_does_not_wrap() {
        let mut days = BTreeMap::new();
        days.insert(0, day(5, 0.0));
        let recap = Recap::of(&days, 2, 1, 1);
        assert_eq!(recap.by_day, [0, 0, 0, 0, 5, 0, 0]);
        assert_eq!(recap.days_out, 1);
        assert_eq!(recap.headline(), "Outside 1 day of the last 7");
    }

    #[test]
    fn merging_keeps_the_larger_count_and_drops_old_days() {
        let mut mine = BTreeMap::new();
        mine.insert(50, day(100, 10.0));
        mine.insert(20, day(1, 1.0));
        let mut theirs = BTreeMap::new();
        theirs.insert(50, day(60, 25.0));
        theirs.insert(51, day(5, 2.0));
        merge(&mut mine, &theirs);

        assert_eq!(
            mine.keys().copied().collect::<Vec<_>>(),
            vec![50, 51],
            "day 20 is long gone"
        );
        assert_eq!(mine[&50], day(100, 25.0));
        let again = mine.clone();
        merge(&mut mine, &again);
        assert_eq!(mine, again, "merging a log into itself changes nothing");
    }

    #[test]
    fn trimming_drops_days_on_either_side() {
        let mut days: BTreeMap<u32, Day> = [0, 86, 87, 100, 113, 114]
            .into_iter()
            .map(|d| (d, Day::default()))
            .collect();
        trim(&mut days, 100);
        assert_eq!(days.keys().copied().collect::<Vec<_>>(), vec![87, 100, 113]);
    }
}
