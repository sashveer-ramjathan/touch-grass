//! Where progress is kept between sessions.

use std::env;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use grass_core::Progress;

fn var(name: &str) -> Option<OsString> {
    env::var_os(name).filter(|value| !value.is_empty())
}

/// The state file: `TOUCHGRASS_STATE` if set, otherwise the platform's usual place for app data.
pub fn default_path() -> Option<PathBuf> {
    if let Some(path) = var("TOUCHGRASS_STATE") {
        return Some(path.into());
    }
    #[cfg(windows)]
    let base = var("APPDATA").map(PathBuf::from);
    #[cfg(target_os = "macos")]
    let base = var("HOME").map(|home| PathBuf::from(home).join("Library").join("Application Support"));
    #[cfg(not(any(windows, target_os = "macos")))]
    let base = var("XDG_STATE_HOME")
        .map(PathBuf::from)
        .or_else(|| var("HOME").map(|home| PathBuf::from(home).join(".local").join("state")));
    base.map(|base| base.join("touch-grass").join("state.json"))
}

/// Loads saved progress. A missing file is a fresh start. A file that cannot be read as progress is
/// moved aside, not overwritten, and the second value says where it went.
pub fn load(path: &Path) -> (Progress, Option<String>) {
    let text = match fs::read_to_string(path) {
        Ok(text) => text,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return (Progress::default(), None),
        Err(error) => {
            return (
                Progress::default(),
                Some(format!("could not read {}: {error}", path.display())),
            );
        }
    };
    match serde_json::from_str(&text) {
        Ok(progress) => (progress, None),
        Err(error) => {
            let aside = path.with_extension("json.unreadable");
            let moved = match fs::rename(path, &aside) {
                Ok(()) => format!("it was moved to {}", aside.display()),
                Err(rename) => format!("and it could not be moved aside ({rename})"),
            };
            (
                Progress::default(),
                Some(format!("saved progress was not readable ({error}); {moved}")),
            )
        }
    }
}

/// Saves progress by writing a new file and swapping it in, so a crash cannot leave half a file.
pub fn save(path: &Path, progress: &Progress) -> io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string_pretty(progress).map_err(io::Error::other)?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, text)?;
    fs::rename(&temp, path)
}

/// Saves progress after folding in whatever is in the file now. Another host (the VS Code view,
/// another terminal) may have saved since this one read it, and its work must not be overwritten.
pub fn save_merged(path: &Path, progress: &mut Progress) -> io::Result<()> {
    if let Ok(text) = fs::read_to_string(path)
        && let Ok(saved) = serde_json::from_str::<Progress>(&text)
    {
        progress.merge(&saved);
    }
    save(path, progress)
}

/// A usage limit lasts at most five hours: an older note of one is stale.
const LIMIT_WINDOW_SECS: u64 = 5 * 60 * 60;

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_secs())
}

/// When the Claude usage limit that is running now was reached, in seconds since 1970. The Claude
/// Code plugin notes it in a file next to the state file. None if there is no note or it is stale.
pub fn limit(state: &Path) -> Option<u64> {
    limit_at(state, now_secs())
}

fn limit_at(state: &Path, now: u64) -> Option<u64> {
    let text = fs::read_to_string(state.with_file_name("claude-limit")).ok()?;
    let when: u64 = text.trim().parse().ok()?;
    (when > 0 && when <= now + 60 && now.saturating_sub(when) < LIMIT_WINDOW_SECS).then_some(when)
}

/// Today as a day number, for streaks. Days change at midnight UTC for now; local midnight needs the
/// time zone, which arrives with the location settings.
pub fn today() -> u32 {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_secs());
    u32::try_from(seconds / 86_400).unwrap_or(u32::MAX)
}

#[cfg(test)]
mod tests {
    use super::*;
    use grass_core::RegionId;

    fn scratch(name: &str) -> PathBuf {
        let dir = env::temp_dir().join(format!("touchgrass-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir.join("nested").join("state.json")
    }

    #[test]
    fn saving_folds_in_what_another_host_saved() {
        let path = scratch("merge");
        let mut theirs = Progress {
            brushed: 9000,
            ..Progress::default()
        };
        theirs.visit(RegionId::Alps);
        save(&path, &theirs).unwrap();

        let mut mine = Progress {
            cut: 40,
            ..Progress::default()
        };
        mine.visit(RegionId::Cape);
        save_merged(&path, &mut mine).unwrap();
        assert_eq!((mine.brushed, mine.cut, mine.visited.len()), (9000, 40, 2));
        assert_eq!(load(&path).0, mine);

        // Something that is not progress is not merged, and is replaced.
        fs::write(&path, "not json").unwrap();
        save_merged(&path, &mut mine).unwrap();
        assert_eq!(load(&path).0, mine);
        let _ = fs::remove_dir_all(path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn a_limit_note_counts_only_while_it_is_fresh() {
        let path = scratch("limit");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let note = path.with_file_name("claude-limit");
        assert_eq!(limit_at(&path, 1_800_000_000), None, "no note");
        fs::write(&note, "1800000000\n").unwrap();
        assert_eq!(limit_at(&path, 1_800_000_100), Some(1_800_000_000));
        assert_eq!(limit_at(&path, 1_800_000_000 + LIMIT_WINDOW_SECS), None, "stale");
        assert_eq!(limit_at(&path, 1_700_000_000), None, "from the future");
        fs::write(&note, "soon").unwrap();
        assert_eq!(limit_at(&path, 1_800_000_100), None, "not a time");
        let _ = fs::remove_dir_all(path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn progress_survives_a_save_and_load() {
        let path = scratch("round-trip");
        let mut progress = Progress {
            xp: 77,
            ..Progress::default()
        };
        progress.visit(RegionId::Iceland);
        progress.check_in(today());
        save(&path, &progress).unwrap();
        save(&path, &progress).unwrap();
        assert_eq!(load(&path), (progress, None));
        assert!(!path.with_extension("json.tmp").exists());
    }

    #[test]
    fn a_missing_file_is_a_fresh_start() {
        assert_eq!(load(&scratch("missing")), (Progress::default(), None));
    }

    #[test]
    fn an_unreadable_file_is_moved_aside_and_not_lost() {
        let path = scratch("unreadable");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "{ not json").unwrap();
        let (progress, warning) = load(&path);
        assert_eq!(progress, Progress::default());
        assert!(warning.unwrap().contains("moved to"));
        let aside = path.with_extension("json.unreadable");
        assert_eq!(fs::read_to_string(aside).unwrap(), "{ not json");
        assert!(!path.exists());
    }

    #[test]
    fn today_is_a_plausible_day_number() {
        assert!(today() > 20_000);
    }
}
