//! The live meadow's state and rules, with no terminal in sight: input goes in, a frame comes out.

use std::fmt::Write as _;

use grass_core::{Calm, Field, Pointer, Progress, REGIONS, RegionId, Tool, Weather};

use crate::canvas::{Look, Rgb, TimeOfDay, paint};

/// Field units per terminal cell. A cell is about twice as tall as it is wide.
const CELL_W: f32 = 8.0;
const CELL_H: f32 = 16.0;
/// Lines under the meadow: status, then keys.
const HUD_ROWS: usize = 2;
/// A terminal has room for about a third of the blades a canvas shows.
pub const DETAIL: f32 = 0.3;
const NOTE_SECS: f32 = 3.0;
const KEYS: &str =
    " 1 hand  2 shears  3 water   r region  w weather  t time  d wind   no mouse? arrows + space   q quit";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Key {
    Char(char),
    Left,
    Right,
    Up,
    Down,
    Esc,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Mouse {
    Move,
    Press,
    Release,
}

#[derive(Debug, Clone, Copy)]
struct Hand {
    x: f32,
    y: f32,
    last_x: f32,
    last_y: f32,
    vx: f32,
    vy: f32,
    down: bool,
    /// Moved with the keyboard, so it needs a marker: there is no mouse pointer to see.
    keyboard: bool,
}

pub struct App {
    field: Field,
    progress: Progress,
    calm: Calm,
    region: RegionId,
    weather: Weather,
    wind_dir: f32,
    look: Look,
    tool: Tool,
    cols: usize,
    rows: usize,
    hand: Option<Hand>,
    note: String,
    note_left: f32,
    seed: u64,
}

impl App {
    pub fn new(
        progress: Progress,
        region: RegionId,
        weather: Weather,
        size: (usize, usize),
        ascii: bool,
    ) -> Self {
        let (cols, rows) = meadow_size(size);
        let seed = 7;
        let mut app = Self {
            field: Field::with_detail(region, cols as f32 * CELL_W, rows as f32 * CELL_H, seed, DETAIL),
            progress,
            calm: Calm::default(),
            region,
            weather,
            wind_dir: 1.0,
            look: Look {
                time: TimeOfDay::Day,
                ascii,
            },
            tool: Tool::Hand,
            cols,
            rows,
            hand: None,
            note: String::new(),
            note_left: 0.0,
            seed,
        };
        app.regrow();
        app
    }

    pub fn progress(&self) -> &Progress {
        &self.progress
    }

    #[cfg(test)]
    pub fn progress_mut(&mut self) -> &mut Progress {
        &mut self.progress
    }

    /// Fits the meadow to a terminal of `size` (columns, rows).
    pub fn resize(&mut self, size: (usize, usize)) {
        let (cols, rows) = meadow_size(size);
        if (cols, rows) != (self.cols, self.rows) {
            (self.cols, self.rows) = (cols, rows);
            self.hand = None;
            self.regrow();
        }
    }

    fn regrow(&mut self) {
        self.field = Field::with_detail(
            self.region,
            self.cols as f32 * CELL_W,
            self.rows as f32 * CELL_H,
            self.seed,
            DETAIL,
        );
        self.field.set_weather(self.weather);
        self.field.set_wind_dir(self.wind_dir);
        self.progress.visit(self.region);
    }

    fn say(&mut self, note: impl Into<String>) {
        self.note = note.into();
        self.note_left = NOTE_SECS;
    }

    /// Handles a key. Returns true when the player asked to leave.
    pub fn key(&mut self, key: Key) -> bool {
        match key {
            Key::Esc | Key::Char('q' | 'Q') => return true,
            Key::Char('1') => self.tool = Tool::Hand,
            Key::Char('2') => self.tool = Tool::Shears,
            Key::Char('3') => {
                if self.progress.water_unlocked() {
                    self.tool = Tool::Water;
                } else {
                    self.say("The watering can unlocks at level 2");
                }
            }
            Key::Char('r') => self.travel(1),
            Key::Char('R') => self.travel(REGIONS.len() - 1),
            Key::Char('w' | 'W') => {
                let at = Weather::ALL.iter().position(|w| *w == self.weather).unwrap_or(0);
                self.weather = Weather::ALL[(at + 1) % Weather::ALL.len()];
                self.field.set_weather(self.weather);
            }
            Key::Char('t' | 'T') => self.look.time = self.look.time.next(),
            Key::Char('d' | 'D') => {
                self.wind_dir = -self.wind_dir;
                self.field.set_wind_dir(self.wind_dir);
            }
            Key::Char(' ') => {
                let hand = self.keyboard_hand();
                hand.down = !hand.down;
            }
            Key::Left => self.nudge(-2.0, 0.0),
            Key::Right => self.nudge(2.0, 0.0),
            Key::Up => self.nudge(0.0, -1.0),
            Key::Down => self.nudge(0.0, 1.0),
            Key::Char(_) => {}
        }
        false
    }

    fn travel(&mut self, steps: usize) {
        let at = RegionId::ALL
            .iter()
            .position(|id| *id == self.region)
            .unwrap_or(0);
        self.region = RegionId::ALL[(at + steps) % RegionId::ALL.len()];
        self.hand = None;
        self.regrow();
        let region = self.region.region();
        self.say(format!("{} · a {} lives here", region.coord, region.resident));
    }

    fn keyboard_hand(&mut self) -> &mut Hand {
        let (x, y) = (self.field.width() / 2.0, self.field.height() * 0.8);
        let hand = self.hand.get_or_insert(Hand {
            x,
            y,
            last_x: x,
            last_y: y,
            vx: 0.0,
            vy: 0.0,
            down: false,
            keyboard: true,
        });
        hand.keyboard = true;
        hand
    }

    fn nudge(&mut self, cols: f32, rows: f32) {
        let (width, height) = (self.field.width(), self.field.height());
        let hand = self.keyboard_hand();
        hand.x = (hand.x + cols * CELL_W).clamp(0.0, width);
        hand.y = (hand.y + rows * CELL_H).clamp(0.0, height);
    }

    /// Handles the mouse at a terminal cell (0-based).
    pub fn mouse(&mut self, col: u16, row: u16, kind: Mouse) {
        if usize::from(row) >= self.rows {
            // Over the status lines: let go, but do not move the hand out of the grass.
            if let (Mouse::Release, Some(hand)) = (kind, self.hand.as_mut()) {
                hand.down = false;
            }
            return;
        }
        let (x, y) = ((f32::from(col) + 0.5) * CELL_W, (f32::from(row) + 0.5) * CELL_H);
        let hand = self.hand.get_or_insert(Hand {
            x,
            y,
            last_x: x,
            last_y: y,
            vx: 0.0,
            vy: 0.0,
            down: false,
            keyboard: false,
        });
        (hand.x, hand.y, hand.keyboard) = (x, y, false);
        match kind {
            Mouse::Press => hand.down = true,
            Mouse::Release => hand.down = false,
            Mouse::Move => {}
        }
    }

    /// Advances the meadow by `dt` seconds.
    pub fn tick(&mut self, dt: f32) {
        let tool = self.tool;
        let pointer = self.hand.as_mut().map(|hand| {
            if dt > 0.0 {
                // The mouse arrives in whole cells, so smooth the speed over a few frames.
                hand.vx += ((hand.x - hand.last_x) / dt - hand.vx) * 0.5;
                hand.vy += ((hand.y - hand.last_y) / dt - hand.vy) * 0.5;
                (hand.last_x, hand.last_y) = (hand.x, hand.y);
            }
            Pointer {
                x: hand.x,
                y: hand.y,
                vx: hand.vx,
                vy: hand.vy,
                down: hand.down,
                tool,
            }
        });
        let events = self.field.step(dt, pointer);
        self.note_left = (self.note_left - dt).max(0.0);
        let resident = self.region.region().resident;
        if events.startled > 0 {
            self.say(format!("You startled the {resident}. Slower next time"));
        } else if events.pets > 0 {
            self.say(format!("The {resident} likes that"));
        }
        let speed = pointer.map(|pointer| pointer.vx.hypot(pointer.vy));
        let outcome = self
            .progress
            .play(self.region, &events, &mut self.calm, dt, speed);
        if outcome.breath {
            self.say("Slow and steady. Take a deep breath".to_owned());
        }
        if let Some(badge) = outcome.badges.first() {
            self.say(format!("Badge earned: {}", badge.label()));
        }
        if let Some(level) = outcome.level {
            self.say(match level {
                2 => "Level 2: the watering can is yours (press 3)".to_owned(),
                level => format!("Level {level}"),
            });
        }
    }

    /// The whole screen as terminal escape codes: the meadow, then the two status lines.
    pub fn frame(&self) -> String {
        let mut canvas = paint(&self.field, self.cols, self.rows, self.look);
        if let Some(hand) = self.hand.filter(|hand| hand.keyboard) {
            let mark = if hand.down { 'x' } else { '+' };
            canvas.put(
                (hand.x / CELL_W) as i32,
                (hand.y / CELL_H) as i32,
                mark,
                Rgb(255, 255, 255),
            );
        }
        // Everything is drawn inside one synchronised update, so the terminal never shows half a frame.
        let mut out = String::from("\x1b[?2026h");
        out.push_str(&canvas.to_ansi(0));
        hud_line(
            &mut out,
            self.rows,
            self.cols,
            &self.status(),
            Rgb(232, 236, 228),
            Rgb(26, 40, 30),
        );
        hud_line(
            &mut out,
            self.rows + 1,
            self.cols,
            KEYS,
            Rgb(150, 164, 150),
            Rgb(18, 28, 22),
        );
        out.push_str("\x1b[0m\x1b[?2026l");
        out
    }

    fn status(&self) -> String {
        let region = self.region.region();
        let (have, need) = self.progress.level_progress();
        let filled = (have * 8 / need.max(1)) as usize;
        let bar = if self.look.ascii {
            ['#', '-']
        } else {
            ['█', '░']
        };
        let bar: String = (0..8).map(|i| if i < filled { bar[0] } else { bar[1] }).collect();
        let tool = match self.tool {
            Tool::Hand => "hand",
            Tool::Shears => "shears",
            Tool::Water => "water",
        };
        let trust = self.progress.trust(self.region).slug();
        let calm = (self.calm.level() * 100.0).round() as u32;
        let mut status = format!(
            " {} · {} · {}  |  {tool}  |  {} brushed  |  calm {calm}%  |  Lv {} {bar}  |  streak {}d  |  {}: {}, {trust}",
            region.label,
            self.weather.slug(),
            self.look.time.slug(),
            thousands(self.progress.brushed),
            self.progress.level(),
            self.progress.streak,
            region.resident,
            self.field.resident().mood.slug(),
        );
        if self.note_left > 0.0 {
            let _ = write!(status, "  |  {}", self.note);
        }
        status
    }
}

/// The meadow's size for a terminal of `size`, leaving room for the status lines.
fn meadow_size((cols, rows): (usize, usize)) -> (usize, usize) {
    (cols.clamp(20, 400), rows.saturating_sub(HUD_ROWS).clamp(6, 200))
}

fn hud_line(out: &mut String, row: usize, cols: usize, text: &str, fg: Rgb, bg: Rgb) {
    let _ = write!(
        out,
        "\x1b[{};1H\x1b[0m\x1b[38;2;{};{};{}m\x1b[48;2;{};{};{}m",
        row + 1,
        fg.0,
        fg.1,
        fg.2,
        bg.0,
        bg.1,
        bg.2
    );
    let mut used = 0;
    for ch in text.chars().take(cols) {
        out.push(ch);
        used += 1;
    }
    out.extend(std::iter::repeat_n(' ', cols - used));
}

fn thousands(n: u64) -> String {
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

    fn app() -> App {
        App::new(
            Progress::default(),
            RegionId::Cotswolds,
            Weather::Clear,
            (100, 30),
            false,
        )
    }

    fn run(app: &mut App, seconds: f32) {
        for _ in 0..(seconds * 30.0) as u32 {
            app.tick(1.0 / 30.0);
        }
    }

    #[test]
    fn the_meadow_leaves_room_for_the_status_lines() {
        assert_eq!(meadow_size((100, 30)), (100, 28));
        assert_eq!(meadow_size((0, 0)), (20, 6));
        assert_eq!(meadow_size((9999, 9999)), (400, 200));
        let app = app();
        assert_eq!((app.field.width(), app.field.height()), (800.0, 448.0));
    }

    #[test]
    fn a_frame_draws_every_row_and_both_status_lines() {
        let frame = app().frame();
        for row in 1..=30 {
            assert!(frame.contains(&format!("\x1b[{row};1H")), "row {row}");
        }
        assert!(!frame.contains("\x1b[31;1H"));
        assert!(frame.contains("Cotswolds, England · clear · day"));
        assert!(frame.contains("q quit"));
        assert!(frame.starts_with("\x1b[?2026h") && frame.ends_with("\x1b[?2026l"));
    }

    #[test]
    fn status_lines_never_run_past_the_edge() {
        let app = App::new(
            Progress::default(),
            RegionId::Cape,
            Weather::Storm,
            (30, 12),
            true,
        );
        let mut out = String::new();
        hud_line(&mut out, 0, 30, &app.status(), Rgb(0, 0, 0), Rgb(0, 0, 0));
        let text = out.rsplit('m').next().unwrap();
        assert_eq!(text.chars().count(), 30);
        let mut short = String::new();
        hud_line(&mut short, 0, 10, "abc", Rgb(0, 0, 0), Rgb(0, 0, 0));
        assert!(short.ends_with("abc       "));
    }

    #[test]
    fn brushing_with_the_mouse_earns_progress() {
        let mut app = app();
        for col in 10..90 {
            app.mouse(col, 22, Mouse::Move);
            app.tick(1.0 / 30.0);
        }
        assert!(app.progress().brushed > 100, "{}", app.progress().brushed);
        assert_eq!(app.progress().last_region, Some(RegionId::Cotswolds));
    }

    #[test]
    fn the_mouse_maps_to_the_middle_of_its_cell_and_presses() {
        let mut app = app();
        app.mouse(10, 5, Mouse::Press);
        let hand = app.hand.unwrap();
        assert_eq!((hand.x, hand.y, hand.down), (84.0, 88.0, true));
        app.mouse(11, 5, Mouse::Move);
        assert!(app.hand.unwrap().down, "dragging keeps the hand down");
        app.mouse(11, 29, Mouse::Release);
        let hand = app.hand.unwrap();
        assert_eq!(
            (hand.x, hand.down),
            (92.0, false),
            "released over the status lines"
        );
    }

    #[test]
    fn shears_cut_where_you_press() {
        let mut app = app();
        assert!(!app.key(Key::Char('2')));
        app.mouse(50, 24, Mouse::Press);
        run(&mut app, 0.2);
        assert!(app.progress().cut > 0);
    }

    #[test]
    fn the_watering_can_is_locked_until_level_two() {
        let mut app = app();
        app.key(Key::Char('3'));
        assert_eq!(app.tool, Tool::Hand);
        assert!(app.status().contains("unlocks at level 2"));
        app.progress_mut().xp = 60;
        app.key(Key::Char('3'));
        assert_eq!(app.tool, Tool::Water);
    }

    #[test]
    fn notes_fade() {
        let mut app = app();
        app.key(Key::Char('3'));
        run(&mut app, NOTE_SECS + 0.2);
        assert!(!app.status().contains("unlocks"));
    }

    #[test]
    fn keys_change_region_weather_time_and_wind() {
        let mut app = app();
        app.key(Key::Char('r'));
        assert_eq!(app.region, RegionId::Scotland);
        assert!(app.status().contains("red squirrel lives here"));
        app.key(Key::Char('R'));
        app.key(Key::Char('R'));
        assert_eq!(app.region, RegionId::Mara);
        assert!(app.progress().visited.contains(&RegionId::Scotland));
        app.key(Key::Char('w'));
        assert_eq!(app.field.weather(), Weather::Breeze);
        app.key(Key::Char('t'));
        assert!(app.status().contains("dusk"));
        app.key(Key::Char('d'));
        assert_eq!(app.field.wind().dir, -1.0);
        app.key(Key::Char('r'));
        assert_eq!(
            app.field.wind().dir,
            -1.0,
            "the wind keeps its direction in the next region"
        );
    }

    #[test]
    fn the_keyboard_can_stand_in_for_a_mouse() {
        let mut app = app();
        app.key(Key::Right);
        let start = app.hand.unwrap();
        assert!(start.keyboard);
        app.key(Key::Char(' '));
        app.key(Key::Left);
        app.key(Key::Left);
        app.key(Key::Up);
        let hand = app.hand.unwrap();
        assert_eq!(
            (hand.x, hand.y, hand.down),
            (start.x - 32.0, start.y - 16.0, true)
        );
        assert!(app.frame().contains('x'), "a pressed keyboard hand is marked");
        for _ in 0..500 {
            app.key(Key::Left);
            app.key(Key::Down);
        }
        let hand = app.hand.unwrap();
        assert_eq!((hand.x, hand.y), (0.0, app.field.height()));
    }

    #[test]
    fn q_and_escape_leave_and_other_keys_do_not() {
        let mut app = app();
        assert!(app.key(Key::Char('q')) && app.key(Key::Esc));
        assert!(!app.key(Key::Char('z')));
    }

    #[test]
    fn resizing_regrows_the_field_once() {
        let mut app = app();
        app.mouse(5, 5, Mouse::Move);
        app.resize((100, 30));
        assert!(app.hand.is_some(), "the same size changes nothing");
        app.resize((60, 20));
        assert!(app.hand.is_none());
        assert_eq!((app.field.width(), app.field.height()), (480.0, 288.0));
    }

    #[test]
    fn numbers_get_thousands_separators() {
        assert_eq!(thousands(0), "0");
        assert_eq!(thousands(999), "999");
        assert_eq!(thousands(1000), "1,000");
        assert_eq!(thousands(1_234_567), "1,234,567");
    }
}
