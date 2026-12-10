//! `touchgrass`: the meadow in a terminal.
//!
//! This first version prints one frame. The live, mouse-driven view comes with the terminal milestone.

mod ascii;

use std::process::ExitCode;

use grass_core::{Field, Pointer, REGIONS, RegionId, Tool, Weather};

const HELP: &str = "\
touchgrass: go outside without leaving your editor

Usage:
  touchgrass preview [region] [weather]   print one frame of a meadow
  touchgrass regions                      list the places you can visit
  touchgrass version                      print the version
  touchgrass help                         show this help

Weather: clear, breeze, rain, storm, snow. The frame is sized from COLUMNS and LINES when they are set.
";

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        None | Some("help" | "--help" | "-h") => print!("{HELP}"),
        Some("version" | "--version" | "-V") => println!("touchgrass {}", grass_core::VERSION),
        Some("regions") => {
            for region in &REGIONS {
                println!(
                    "{:<10} {:<30} {:<24} {}",
                    region.slug, region.label, region.coord, region.resident
                );
            }
        }
        Some("preview") => match preview(&args[1..]) {
            Ok(frame) => println!("{frame}"),
            Err(problem) => {
                eprintln!("touchgrass: {problem}");
                return ExitCode::from(2);
            }
        },
        Some(other) => {
            eprintln!("touchgrass: unknown command '{other}'\n\n{HELP}");
            return ExitCode::from(2);
        }
    }
    ExitCode::SUCCESS
}

fn preview(args: &[String]) -> Result<String, String> {
    let region = match args.first() {
        None => RegionId::Cotswolds,
        Some(slug) => RegionId::from_slug(slug)
            .ok_or_else(|| format!("unknown region '{slug}'; run 'touchgrass regions' for the list"))?,
    };
    let weather = match args.get(1) {
        None => Weather::Breeze,
        Some(slug) => Weather::from_slug(slug)
            .ok_or_else(|| format!("unknown weather '{slug}'; use clear, breeze, rain, storm or snow"))?,
    };
    let cols = env_size("COLUMNS", 100).clamp(40, 240);
    let rows = env_size("LINES", 26).saturating_sub(3).clamp(10, 60);
    Ok(frame(region, weather, cols, rows))
}

fn env_size(name: &str, fallback: usize) -> usize {
    std::env::var(name)
        .ok()
        .and_then(|value| value.parse().ok())
        .unwrap_or(fallback)
}

/// Lets the wind settle, drags a hand through the grass, and draws the result.
fn frame(region: RegionId, weather: Weather, cols: usize, rows: usize) -> String {
    // A terminal cell is about twice as tall as it is wide.
    let (width, height) = (cols as f32 * 8.0, rows as f32 * 16.0);
    let mut field = Field::new(region, width, height, 7);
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
        "{}\n{}  ·  {}  ·  {}  ·  a {} lives here",
        ascii::render(&field, cols, rows),
        info.label,
        info.coord,
        weather.slug(),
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
                let text = frame(region, weather, 60, 16);
                assert_eq!(text.split('\n').count(), 17, "{region:?} {weather:?}");
                assert!(text.contains(region.region().label));
            }
        }
    }

    #[test]
    fn a_dragged_hand_leaves_a_flattened_trail() {
        let text = frame(RegionId::Cotswolds, Weather::Clear, 100, 24);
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
    }
}
