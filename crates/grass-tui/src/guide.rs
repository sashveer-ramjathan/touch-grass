//! The field guide as lines of text: today's quests, the quests and the stamp of the region you are
//! in, every region (the ones not yet visited as question marks), and the badges.

use grass_core::quest::thousands;
use grass_core::{Badge, Progress, Quest, REGIONS, RegionId};

/// The marks for done, not done and gold.
fn marks(ascii: bool) -> [&'static str; 3] {
    if ascii {
        ["[x]", "[ ]", "[*]"]
    } else {
        ["●", "○", "★"]
    }
}

fn days(n: u32) -> String {
    if n == 1 {
        "1 day".to_owned()
    } else {
        format!("{n} days")
    }
}

fn quest_line(quest: &Quest, ascii: bool) -> String {
    let [done, open, _] = marks(ascii);
    if quest.done {
        format!("   {done} {:<40} done", quest.label)
    } else {
        format!(
            "   {open} {:<40} {} of {}",
            quest.label,
            thousands(quest.have),
            thousands(quest.need)
        )
    }
}

/// Every line of the guide, top to bottom. The caller shows as many as fit and scrolls the rest.
pub fn lines(progress: &Progress, here: RegionId, ascii: bool) -> Vec<String> {
    let [done, open, gold] = marks(ascii);
    let mut out = vec![
        format!(
            " FIELD GUIDE   Level {} · {} in a row (best {}) · {} brushed · {} deep breaths · {} of {} stamps",
            progress.level(),
            days(progress.streak),
            progress.best_streak,
            thousands(progress.brushed),
            progress.breaths,
            progress.stamps.len(),
            REGIONS.len(),
        ),
        String::new(),
        " TODAY".to_owned(),
    ];
    out.extend(
        progress
            .daily_quests()
            .iter()
            .map(|quest| quest_line(quest, ascii)),
    );

    // The week ends on the day the player last checked in, which while playing is today.
    out.push(String::new());
    out.extend(crate::recap::lines(progress, progress.daily.day, ascii));

    let region = here.region();
    out.push(String::new());
    out.push(if progress.mastered.contains(&here) {
        format!(
            " {} · mastered, and the {} stamp is gold",
            region.label.to_uppercase(),
            region.stamp
        )
    } else if progress.stamps.contains(&here) {
        format!(
            " {} · you hold the {} stamp",
            region.label.to_uppercase(),
            region.stamp
        )
    } else {
        format!(
            " {} · the {} stamp: {}",
            region.label.to_uppercase(),
            region.stamp,
            region.stamp_how().to_lowercase()
        )
    });
    out.extend(
        progress
            .region_quests(here)
            .iter()
            .map(|quest| quest_line(quest, ascii)),
    );

    out.push(String::new());
    out.push(format!(
        " REGIONS · {} of {} visited",
        progress.visited.len(),
        REGIONS.len()
    ));
    for region in &REGIONS {
        if !progress.visited.contains(&region.id) {
            out.push("   ?  not visited yet".to_owned());
            continue;
        }
        let mark = if progress.mastered.contains(&region.id) {
            gold
        } else if progress.stamps.contains(&region.id) {
            done
        } else {
            open
        };
        let finished = progress
            .region_quests(region.id)
            .iter()
            .filter(|quest| quest.done)
            .count();
        let stamp = if progress.stamps.contains(&region.id) {
            region.stamp
        } else {
            "no stamp yet"
        };
        out.push(format!(
            "   {mark} {:<30} {:<24} {stamp} · {finished} of 5 quests",
            region.label,
            format!("{}: {}", region.resident, progress.trust(region.id).slug()),
        ));
    }

    out.push(String::new());
    out.push(format!(
        " BADGES · {} of {}",
        progress.badges.len(),
        Badge::ALL.len()
    ));
    for badge in Badge::ALL {
        let (mark, how) = if progress.badges.contains(&badge) {
            (done, "earned")
        } else {
            (open, badge.how())
        };
        out.push(format!("   {mark} {:<22} {how}", badge.label()));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_player_sees_one_region_and_question_marks_for_the_rest() {
        let mut progress = Progress::default();
        progress.visit(RegionId::Cape);
        let lines = lines(&progress, RegionId::Cape, true);
        let unknown = lines
            .iter()
            .filter(|line| line.contains("not visited yet"))
            .count();
        assert_eq!(unknown, REGIONS.len() - 1);
        assert!(
            lines[0].contains("Level 1") && lines[0].contains("0 of 12 stamps"),
            "{}",
            lines[0]
        );
        assert!(
            lines
                .iter()
                .any(|line| line.contains("the Tablecloth layer stamp: brush 1,000 blades here in a breeze")),
            "{lines:#?}"
        );
        assert!(
            lines
                .iter()
                .any(|line| line.contains("[ ] Brush 6,000 blades here") && line.ends_with("0 of 6,000"))
        );
        assert!(lines.iter().any(|line| line.contains("BADGES · 0 of 13")));
        assert!(lines.iter().all(|line| line.is_ascii() || line.contains('·')));
    }

    #[test]
    fn what_was_earned_is_marked() {
        let mut progress = Progress::default();
        progress.visit(RegionId::Mongolia);
        progress.add_trust(RegionId::Mongolia, 0.7);
        progress.stamps.insert(RegionId::Mongolia);
        progress.mastered.insert(RegionId::Mongolia);
        progress.settle();
        let lines = lines(&progress, RegionId::Mongolia, true);
        assert!(
            lines
                .iter()
                .any(|line| line.contains("mastered, and the Guest of the ger stamp is gold"))
        );
        assert!(
            lines
                .iter()
                .any(|line| line.contains("[*] Orkhon Valley, Mongolia") && line.contains("pika: friendly"))
        );
        assert!(
            lines
                .iter()
                .any(|line| line.contains("[x] First friend") && line.ends_with("earned"))
        );
        assert!(
            lines
                .iter()
                .any(|line| line.contains("[x] Earn the stamp: Guest of the ger") && line.ends_with("done"))
        );
    }
}
