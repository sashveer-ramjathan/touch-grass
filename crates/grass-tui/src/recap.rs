//! The week's recap as lines of text: `touchgrass recap` prints it, and the field guide shows it.

use grass_core::Progress;
use grass_core::recap::{RECAP_DAYS, date};

/// Bars from the lowest to the tallest.
const BLOCKS: [&str; 8] = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
/// Facts on one line, so that the card fits a narrow pane.
const FACTS_PER_LINE: usize = 2;

/// One mark for each day: what was brushed, against the week's busiest day. A day in the meadow
/// always shows something, even with nothing brushed; a day away is a dot.
fn bars(by_day: &[u64; RECAP_DAYS], been: &[bool; RECAP_DAYS], ascii: bool) -> [String; RECAP_DAYS] {
    let most = by_day.iter().copied().max().unwrap_or(0).max(1);
    std::array::from_fn(|slot| {
        if !been[slot] {
            return if ascii { "." } else { "·" }.to_owned();
        }
        let steps: u64 = if ascii { 9 } else { BLOCKS.len() as u64 };
        // 1 to `steps`: rounded up, so that a little brushing is not drawn as none.
        let height = (by_day[slot] * steps).div_ceil(most).clamp(1, steps);
        if ascii {
            height.to_string()
        } else {
            BLOCKS[height as usize - 1].to_owned()
        }
    })
}

/// The recap of the seven days ending on `today`, top to bottom.
pub fn lines(progress: &Progress, today: u32, ascii: bool) -> Vec<String> {
    let recap = progress.recap(today);
    let mut out = vec![
        format!(" THIS WEEK · to {}", date(today)),
        format!("   {} · {}", recap.headline(), recap.standing()),
        format!("   {}", recap.weekdays.join(" ")),
        format!(
            "   {}",
            bars(&recap.by_day, &recap.been, ascii)
                .map(|bar| format!(" {bar} "))
                .join(" ")
        ),
    ];
    let facts: Vec<String> = recap
        .facts()
        .into_iter()
        .map(|(count, label)| format!("{count} {label}"))
        .collect();
    out.extend(
        facts
            .chunks(FACTS_PER_LINE)
            .map(|line| format!("   {}", line.join(" · "))),
    );
    out.extend(recap.earned().into_iter().map(|line| format!("   {line}")));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use grass_core::{Day, RegionId};

    fn week() -> Progress {
        let mut progress = Progress::default();
        progress.days.insert(
            20_794,
            Day {
                brushed: 4_000,
                secs: 400.0,
                pets: 3,
                ..Day::default()
            },
        );
        progress.days.insert(
            20_796,
            Day {
                brushed: 300,
                secs: 45.0,
                stamps: [RegionId::Alps].into(),
                ..Day::default()
            },
        );
        progress.days.insert(20_797, Day::default());
        progress.streak = 2;
        progress
    }

    #[test]
    fn the_card_shows_each_day_and_what_was_done() {
        let lines = lines(&week(), 20_797, false);
        assert_eq!(lines[0], " THIS WEEK · to 10 December 2026");
        assert_eq!(
            lines[1],
            "   Outside 3 days of the last 7 · Level 1 · 2 day streak"
        );
        assert_eq!(lines[2], "   Fri Sat Sun Mon Tue Wed Thu");
        assert_eq!(lines[3], "    ·   ·   ·   █   ·   ▁   ▁ ");
        assert_eq!(lines[4], "   4,300 blades brushed · 7 minutes in the grass");
        assert_eq!(lines[5], "   3 strokes for the animals");
        assert_eq!(lines[6], "   Stamp: Bell ringer");
        assert_eq!(lines.len(), 7);
        // Each mark sits under the middle of its weekday.
        let under = |line: &str, column: usize| line.chars().nth(column).unwrap();
        assert_eq!((under(&lines[2], 16), under(&lines[3], 16)), ('o', '█'));
    }

    #[test]
    fn plain_text_marks_use_digits_and_dots() {
        let lines = lines(&week(), 20_797, true);
        assert_eq!(lines[3], "    .   .   .   9   .   1   1 ");
        assert!(lines[3].is_ascii());
    }

    #[test]
    fn an_empty_week_says_so_and_lists_nothing() {
        let lines = lines(&Progress::default(), 20_797, false);
        assert_eq!(lines.len(), 4);
        assert_eq!(lines[1], "   No grass touched this week · Level 1");
        assert_eq!(lines[3], "    ·   ·   ·   ·   ·   ·   · ");
    }
}
