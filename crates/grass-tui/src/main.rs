//! `touchgrass`: the meadow in a terminal.

mod app;
mod ascii;
mod canvas;
mod guide;
mod live;
mod recap;
mod store;
mod weather;

use std::io::IsTerminal;
use std::process::ExitCode;

use grass_core::{Field, Pointer, Progress, REGIONS, RegionId, Tool, Trust, Weather};

const HELP: &str = "\
touchgrass: go outside without leaving your editor

Usage:
  touchgrass [play] [region] [weather] [options]     open the meadow (the default in a terminal)
  touchgrass preview [region] [weather] [--braille]  print one frame as plain text
  touchgrass stats                                   show your progress and where it is saved
  touchgrass recap [--ascii]                         show your last seven days
  touchgrass weather CITY | --locate                 look up the real sky once and print it
  touchgrass regions                                 list the places you can visit
  touchgrass version                                 print the version
  touchgrass help                                    show this help

Options for play:
  --fps N        frames a second to aim for, 5 to 240 (default 30)
  --ascii        plain characters, for terminals or fonts without braille
  --city NAME    show the real weather, wind and light over a city (or set TOUCHGRASS_CITY)
  --locate       the same, for the city your public IP address suggests

Weather: clear, breeze, rain, storm, snow.
If 'touchgrass preview --braille' shows boxes instead of fine dots, your font has no braille:
play with --ascii.
In the meadow: move the mouse to brush the grass, hold the button to press it flat, cut it or
water it. Keep your hand still and the animal that lives there may come over.
Live weather comes from open-meteo.com. --locate asks geojs.io where your IP address is; nothing
is sent anywhere unless you use --city, TOUCHGRASS_CITY or --locate.
";

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let rest = args.get(1..).unwrap_or_default();
    let result = match args.first().map(String::as_str) {
        None if std::io::stdout().is_terminal() => play(&[]),
        None | Some("help" | "--help" | "-h") => {
            print!("{HELP}");
            Ok(())
        }
        Some("version" | "--version" | "-V") => {
            println!("touchgrass {}", grass_core::VERSION);
            Ok(())
        }
        Some("regions") => {
            for region in &REGIONS {
                println!(
                    "{:<10} {:<30} {:<24} {}",
                    region.slug, region.label, region.coord, region.resident
                );
            }
            Ok(())
        }
        Some("stats") => {
            print!("{}", stats());
            Ok(())
        }
        Some("recap") => {
            let (progress, _) = store::default_path()
                .as_deref()
                .map_or((Progress::default(), None), store::load);
            let ascii = rest.iter().any(|arg| arg == "--ascii");
            println!(
                "{}",
                recap::lines(&progress, store::today(), ascii).join(
                    "
"
                )
            );
            Ok(())
        }
        Some("weather") => sky_now(rest).map(|sky| println!("{sky}")),
        Some("preview") => preview(rest).map(|frame| println!("{frame}")),
        Some("play") => play(rest),
        // `touchgrass mara storm` and `touchgrass --ascii` are short for `touchgrass play ...`.
        Some(first) if first.starts_with("--") || RegionId::from_slug(first).is_some() => play(&args),
        Some(other) => Err(format!("unknown command '{other}'\n\n{HELP}")),
    };
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(problem) => {
            eprintln!("touchgrass: {problem}");
            ExitCode::from(2)
        }
    }
}

#[derive(Debug, PartialEq)]
struct PlayOptions {
    region: Option<RegionId>,
    /// None when no weather was named: the default, or the real weather if a city was given.
    weather: Option<Weather>,
    fps: u32,
    ascii: bool,
    city: Option<String>,
    locate: bool,
}

fn region_arg(slug: &str) -> Result<RegionId, String> {
    RegionId::from_slug(slug)
        .ok_or_else(|| format!("unknown region '{slug}'; run 'touchgrass regions' for the list"))
}

fn weather_arg(slug: &str) -> Result<Weather, String> {
    Weather::from_slug(slug)
        .ok_or_else(|| format!("unknown weather '{slug}'; use clear, breeze, rain, storm or snow"))
}

fn play_options(args: &[String]) -> Result<PlayOptions, String> {
    let mut options = PlayOptions {
        region: None,
        weather: None,
        fps: 30,
        ascii: false,
        city: None,
        locate: false,
    };
    let mut places = 0;
    let mut args = args.iter();
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--ascii" => options.ascii = true,
            "--locate" => options.locate = true,
            "--city" => {
                let name = args
                    .next()
                    .map(|name| name.trim())
                    .filter(|name| !name.is_empty() && !name.starts_with("--"))
                    .ok_or("--city needs a name, for example --city Reykjavik")?;
                options.city = Some(name.chars().take(80).collect());
            }
            "--fps" => {
                let value = args.next().ok_or("--fps needs a number, for example --fps 60")?;
                options.fps = match value.parse() {
                    Ok(fps) if (5..=240).contains(&fps) => fps,
                    _ => return Err(format!("--fps must be a number from 5 to 240, not '{value}'")),
                };
            }
            option if option.starts_with("--") => return Err(format!("unknown option '{option}'")),
            slug => {
                match places {
                    0 => options.region = Some(region_arg(slug)?),
                    1 => options.weather = Some(weather_arg(slug)?),
                    _ => return Err(format!("unexpected '{slug}'")),
                }
                places += 1;
            }
        }
    }
    Ok(options)
}

fn play(args: &[String]) -> Result<(), String> {
    let options = play_options(args)?;
    if !std::io::stdout().is_terminal() || !std::io::stdin().is_terminal() {
        return Err("the meadow needs a terminal; use 'touchgrass preview' to print one frame".to_owned());
    }
    let path = store::default_path();
    let (mut progress, warning) = path.as_deref().map_or((Progress::default(), None), store::load);
    progress.check_in(store::today());
    // No region named: go back to where you were last.
    let region = options.region.or(progress.last_region).unwrap_or(REGIONS[0].id);
    let weather = options.weather.unwrap_or(Weather::Breeze);
    let mut app = app::App::new(progress, region, weather, (80, 24), options.ascii);
    // The real sky, if the player said where they are. Weather named on the command line wins.
    let city = options.city.or_else(|| {
        std::env::var("TOUCHGRASS_CITY")
            .ok()
            .filter(|city| !city.trim().is_empty())
    });
    let source = match city {
        Some(city) => Some(weather::Source::City(city.trim().to_owned())),
        None if options.locate => Some(weather::Source::Ip),
        None => None,
    };
    let skies = source.map(weather::watch);
    app.follow_sky(skies.is_some() && options.weather.is_none());
    // Every half minute: save, so that a closed window loses little, and see whether Claude has
    // reached a limit, which makes this a break worth a bonus.
    let mut housekeeping = |app: &mut app::App| {
        if let Some(path) = &path {
            // A failure here is reported by the save on the way out.
            let _ = store::save_merged(path, app.progress_mut());
            app.set_limit(store::limit(path));
        }
    };
    housekeeping(&mut app);
    let ran = live::run(&mut app, options.fps, &mut housekeeping, skies.as_ref());
    let saved = match &path {
        Some(path) => store::save_merged(path, app.progress_mut())
            .map_err(|error| format!("{}: {error}", path.display())),
        None => Err("no home folder was found".to_owned()),
    };
    if let Some(warning) = warning {
        eprintln!("touchgrass: {warning}");
    }
    let progress = app.progress();
    println!(
        "You brushed {} blades. Level {}, {} day streak.",
        progress.brushed,
        progress.level(),
        progress.streak
    );
    ran.map_err(|error| format!("the terminal stopped responding: {error}"))?;
    saved.map_err(|problem| format!("your progress was not saved: {problem}"))
}

/// Looks up the real sky once, to check that live weather can be had from this machine.
fn sky_now(args: &[String]) -> Result<String, String> {
    let source = match args {
        [flag] if flag == "--locate" => weather::Source::Ip,
        [] => {
            return Err(
                "name a city, for example 'touchgrass weather Reykjavik', or use --locate".to_owned(),
            );
        }
        words if words.iter().any(|word| word.starts_with("--")) => {
            return Err(format!("unknown option in '{}'", words.join(" ")));
        }
        words => weather::Source::City(words.join(" ")),
    };
    let sky = weather::look(&source)?;
    let wind = if sky.wind_dir < 0.0 { "left" } else { "right" };
    Ok(format!(
        "{}\nIn the meadow: {}, {}, wind blowing to the {wind}",
        sky.describe(),
        sky.weather.slug(),
        sky.time.slug()
    ))
}

fn stats() -> String {
    let path = store::default_path();
    let (progress, warning) = path.as_deref().map_or((Progress::default(), None), store::load);
    let (have, need) = progress.level_progress();
    let mut out = format!(
        "Level {} ({have} of {need} to the next)\n{} blades brushed, {} cut, {} watered, {} strokes\n{} deep breaths, {} of {} badges, {} of {} stamps, {} regions mastered, {} breaks at a Claude limit\nStreak {} days, best {}\n",
        progress.level(),
        progress.brushed,
        progress.cut,
        progress.watered,
        progress.pets,
        progress.breaths,
        progress.badges.len(),
        grass_core::Badge::ALL.len(),
        progress.stamps.len(),
        REGIONS.len(),
        progress.mastered.len(),
        progress.breaks,
        progress.streak,
        progress.best_streak,
    );
    for region in &REGIONS {
        if !progress.visited.contains(&region.id) {
            continue;
        }
        let trust = match progress.trust(region.id) {
            Trust::Wary => "wary",
            Trust::Curious => "curious",
            Trust::Friendly => "friendly",
            Trust::Bonded => "bonded",
        };
        out.push_str(&format!(
            "  {:<30} the {} is {trust}\n",
            region.label, region.resident
        ));
    }
    match path {
        Some(path) => out.push_str(&format!("Saved in {}\n", path.display())),
        None => out.push_str("No home folder was found, so progress is not saved\n"),
    }
    if let Some(warning) = warning {
        out.push_str(&format!("Warning: {warning}\n"));
    }
    out
}

fn preview(args: &[String]) -> Result<String, String> {
    let braille = args.iter().any(|arg| arg == "--braille");
    let args: Vec<&String> = args.iter().filter(|arg| *arg != "--braille").collect();
    let region = args
        .first()
        .map_or(Ok(RegionId::Cotswolds), |slug| region_arg(slug))?;
    let weather = args
        .get(1)
        .map_or(Ok(Weather::Breeze), |slug| weather_arg(slug))?;
    let cols = env_size("COLUMNS", 100).clamp(40, 240);
    let rows = env_size("LINES", 26).saturating_sub(3).clamp(10, 60);
    Ok(frame(region, weather, cols, rows, braille))
}

fn env_size(name: &str, fallback: usize) -> usize {
    std::env::var(name)
        .ok()
        .and_then(|value| value.parse().ok())
        .unwrap_or(fallback)
}

/// Lets the wind settle, drags a hand through the grass, and draws the result.
fn frame(region: RegionId, weather: Weather, cols: usize, rows: usize, braille: bool) -> String {
    // A terminal cell is about twice as tall as it is wide.
    let (width, height) = (cols as f32 * 8.0, rows as f32 * 16.0);
    let mut field = Field::with_detail(region, width, height, 7, app::DETAIL);
    field.set_weather(weather);
    let dt = 1.0 / 60.0;
    for _ in 0..180 {
        field.step(dt, None);
    }
    let (from, to, y) = (width * 0.2, width * 0.55, height * 0.8);
    let speed = (to - from) / 0.75;
    for i in 0..45 {
        let x = from + (to - from) * i as f32 / 44.0;
        field.step(
            dt,
            Some(Pointer {
                x,
                y,
                vx: speed,
                vy: 0.0,
                down: true,
                tool: Tool::Hand,
            }),
        );
    }
    let info = field.region();
    format!(
        "{}\n{}  ·  {}  ·  {}  ·  {} {} lives here",
        if braille {
            canvas::paint(&field, cols, rows, canvas::Look::default()).to_plain()
        } else {
            ascii::render(&field, cols, rows)
        },
        info.label,
        info.coord,
        weather.slug(),
        app::article(info.resident),
        info.resident
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| (*s).to_owned()).collect()
    }

    #[test]
    fn every_region_and_weather_draws_a_frame() {
        for region in RegionId::ALL {
            for weather in Weather::ALL {
                let text = frame(region, weather, 60, 16, region as usize % 2 == 0);
                assert_eq!(text.split('\n').count(), 17, "{region:?} {weather:?}");
                assert!(text.contains(region.region().label));
            }
        }
    }

    #[test]
    fn a_dragged_hand_leaves_a_flattened_trail() {
        let text = frame(RegionId::Cotswolds, Weather::Clear, 100, 24, false);
        assert!(text.contains('_'), "{text}");
    }

    #[test]
    fn bad_arguments_are_explained() {
        assert!(
            preview(&args(&["atlantis"]))
                .unwrap_err()
                .contains("unknown region")
        );
        assert!(
            preview(&args(&["cape", "sharknado"]))
                .unwrap_err()
                .contains("unknown weather")
        );
        assert!(preview(&args(&["cape", "storm"])).is_ok());
        let braille = preview(&args(&["--braille", "cape"])).unwrap();
        assert!(
            braille
                .chars()
                .any(|ch| ("⠁"..="⣿").contains(&ch.to_string().as_str()))
        );
    }

    #[test]
    fn play_options_are_read_in_any_order() {
        let options = play_options(&args(&["--fps", "60", "mara", "--ascii", "storm"])).unwrap();
        let expected = PlayOptions {
            region: Some(RegionId::Mara),
            weather: Some(Weather::Storm),
            fps: 60,
            ascii: true,
            city: None,
            locate: false,
        };
        assert_eq!(options, expected);
        let defaults = PlayOptions {
            region: None,
            weather: None,
            fps: 30,
            ascii: false,
            city: None,
            locate: false,
        };
        assert_eq!(play_options(&[]).unwrap(), defaults);

        let args = |words: &[&str]| words.iter().map(|word| (*word).to_owned()).collect::<Vec<_>>();
        let live = play_options(&args(&["--city", " San Francisco ", "--locate"])).unwrap();
        assert_eq!((live.city.as_deref(), live.locate), (Some("San Francisco"), true));
        assert!(play_options(&args(&["--city"])).is_err());
        assert!(play_options(&args(&["--city", "--ascii"])).is_err());
        assert!(play_options(&args(&["--city", "  "])).is_err());
    }

    #[test]
    fn bad_play_options_are_explained() {
        let problem = |list: &[&str]| play_options(&args(list)).unwrap_err();
        assert!(problem(&["--fps"]).contains("needs a number"));
        assert!(problem(&["--fps", "fast"]).contains("5 to 240"));
        assert!(problem(&["--fps", "1000"]).contains("5 to 240"));
        assert!(problem(&["--turbo"]).contains("unknown option"));
        assert!(problem(&["narnia"]).contains("unknown region"));
        assert!(problem(&["cape", "rain", "again"]).contains("unexpected"));
    }
}
