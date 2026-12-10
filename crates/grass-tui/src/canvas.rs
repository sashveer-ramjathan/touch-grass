//! A grid of coloured terminal cells, and how a meadow is painted onto it.
//!
//! Grass is drawn with braille characters, which give two dots across and four down in every cell,
//! so a blade can be a thin curved line instead of a column of slashes.

use std::fmt::Write as _;

use grass_core::{Field, Mood, Resident, Weather};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rgb(pub u8, pub u8, pub u8);

impl Rgb {
    pub fn mix(self, other: Rgb, t: f32) -> Rgb {
        let t = t.clamp(0.0, 1.0);
        let channel = |a: u8, b: u8| (f32::from(a) + (f32::from(b) - f32::from(a)) * t).round() as u8;
        Rgb(
            channel(self.0, other.0),
            channel(self.1, other.1),
            channel(self.2, other.2),
        )
    }

    pub fn scale(self, k: f32) -> Rgb {
        let channel = |a: u8| (f32::from(a) * k).round().clamp(0.0, 255.0) as u8;
        Rgb(channel(self.0), channel(self.1), channel(self.2))
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TimeOfDay {
    Dawn,
    #[default]
    Day,
    Dusk,
    Night,
}

impl TimeOfDay {
    pub fn next(self) -> TimeOfDay {
        match self {
            TimeOfDay::Dawn => TimeOfDay::Day,
            TimeOfDay::Day => TimeOfDay::Dusk,
            TimeOfDay::Dusk => TimeOfDay::Night,
            TimeOfDay::Night => TimeOfDay::Dawn,
        }
    }

    pub fn slug(self) -> &'static str {
        match self {
            TimeOfDay::Dawn => "dawn",
            TimeOfDay::Day => "day",
            TimeOfDay::Dusk => "dusk",
            TimeOfDay::Night => "night",
        }
    }
}

/// How to draw: the light, and whether the terminal can show braille and block characters.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Look {
    pub time: TimeOfDay,
    /// Plain ASCII characters only, for terminals and fonts without braille.
    pub ascii: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Cell {
    /// A character placed here, which wins over any braille dots.
    ch: Option<char>,
    /// Braille dots set in this cell.
    dots: u8,
    fg: Rgb,
    bg: Rgb,
}

impl Cell {
    fn glyph(&self) -> char {
        match (self.ch, self.dots) {
            (Some(ch), _) => ch,
            (None, 0) => ' ',
            (None, dots) => char::from_u32(0x2800 + u32::from(dots)).unwrap_or(' '),
        }
    }
}

/// Bit for the dot at (column 0..2, row 0..4) inside a braille cell.
const DOT: [[u8; 2]; 4] = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Canvas {
    cols: usize,
    rows: usize,
    cells: Vec<Cell>,
}

impl Canvas {
    pub fn new(cols: usize, rows: usize) -> Self {
        let (cols, rows) = (cols.max(1), rows.max(1));
        let blank = Cell {
            ch: None,
            dots: 0,
            fg: Rgb(255, 255, 255),
            bg: Rgb(0, 0, 0),
        };
        Self {
            cols,
            rows,
            cells: vec![blank; cols * rows],
        }
    }

    pub fn cols(&self) -> usize {
        self.cols
    }

    pub fn rows(&self) -> usize {
        self.rows
    }

    fn cell_mut(&mut self, col: i32, row: i32) -> Option<&mut Cell> {
        let (col, row) = (usize::try_from(col).ok()?, usize::try_from(row).ok()?);
        (col < self.cols && row < self.rows).then(|| &mut self.cells[row * self.cols + col])
    }

    pub fn fill_row(&mut self, row: usize, bg: Rgb) {
        if row < self.rows {
            for cell in &mut self.cells[row * self.cols..(row + 1) * self.cols] {
                cell.bg = bg;
            }
        }
    }

    /// Sets one braille dot. Coordinates are in dots: two per cell across, four down.
    pub fn dot(&mut self, x: f32, y: f32, color: Rgb) {
        if x < 0.0 || y < 0.0 || !x.is_finite() || !y.is_finite() {
            return;
        }
        let (dx, dy) = (x as usize, y as usize);
        let (col, row) = (dx / 2, dy / 4);
        if col < self.cols && row < self.rows {
            let cell = &mut self.cells[row * self.cols + col];
            cell.ch = None;
            cell.dots |= DOT[dy % 4][dx % 2];
            cell.fg = color;
        }
    }

    /// Draws a line of braille dots.
    pub fn line(&mut self, from: (f32, f32), to: (f32, f32), color: Rgb) {
        let (dx, dy) = (to.0 - from.0, to.1 - from.1);
        let steps = dx.abs().max(dy.abs()).ceil().clamp(1.0, 2000.0);
        for i in 0..=steps as usize {
            let t = i as f32 / steps;
            self.dot(from.0 + dx * t, from.1 + dy * t, color);
        }
    }

    /// Places a character, keeping the cell's background.
    pub fn put(&mut self, col: i32, row: i32, ch: char, fg: Rgb) {
        if let Some(cell) = self.cell_mut(col, row) {
            (cell.ch, cell.dots, cell.fg) = (Some(ch), 0, fg);
        }
    }

    /// Places a character on its own background colour.
    pub fn put_on(&mut self, col: i32, row: i32, ch: char, fg: Rgb, bg: Rgb) {
        if let Some(cell) = self.cell_mut(col, row) {
            *cell = Cell {
                ch: Some(ch),
                dots: 0,
                fg,
                bg,
            };
        }
    }

    /// The canvas as text without colour, one line per row.
    pub fn to_plain(&self) -> String {
        let lines: Vec<String> = self
            .cells
            .chunks(self.cols)
            .map(|row| row.iter().map(Cell::glyph).collect())
            .collect();
        lines.join("\n")
    }

    /// The canvas as terminal escape codes, drawn from screen row `top` (0-based) down.
    pub fn to_ansi(&self, top: usize) -> String {
        let mut out = String::with_capacity(self.cells.len() * 8);
        for (row, cells) in self.cells.chunks(self.cols).enumerate() {
            let _ = write!(out, "\x1b[{};1H", top + row + 1);
            let (mut fg, mut bg) = (None, None);
            for cell in cells {
                if bg != Some(cell.bg) {
                    let _ = write!(out, "\x1b[48;2;{};{};{}m", cell.bg.0, cell.bg.1, cell.bg.2);
                    bg = Some(cell.bg);
                }
                let glyph = cell.glyph();
                if glyph != ' ' && fg != Some(cell.fg) {
                    let _ = write!(out, "\x1b[38;2;{};{};{}m", cell.fg.0, cell.fg.1, cell.fg.2);
                    fg = Some(cell.fg);
                }
                out.push(glyph);
            }
        }
        out.push_str("\x1b[0m");
        out
    }
}

struct Palette {
    sky_top: Rgb,
    sky_low: Rgb,
    ground_far: Rgb,
    ground_near: Rgb,
    grass_far: Rgb,
    grass_near: Rgb,
    seed: Rgb,
    light: Rgb,
    fall: Rgb,
}

fn palette(time: TimeOfDay, weather: Weather) -> Palette {
    let (sky_top, sky_low, light, bright) = match time {
        TimeOfDay::Dawn => (Rgb(112, 136, 200), Rgb(250, 196, 158), Rgb(255, 222, 170), 0.9),
        TimeOfDay::Day => (Rgb(84, 156, 228), Rgb(176, 214, 242), Rgb(255, 244, 190), 1.0),
        TimeOfDay::Dusk => (Rgb(66, 66, 128), Rgb(240, 142, 92), Rgb(255, 170, 110), 0.78),
        TimeOfDay::Night => (Rgb(8, 12, 34), Rgb(28, 38, 78), Rgb(226, 232, 255), 0.42),
    };
    let mut pal = Palette {
        sky_top,
        sky_low,
        ground_far: Rgb(74, 124, 72).scale(bright),
        ground_near: Rgb(22, 58, 30).scale(bright),
        grass_far: Rgb(132, 178, 112).scale(bright),
        grass_near: Rgb(58, 148, 62).scale(bright),
        seed: Rgb(222, 196, 120).scale(bright),
        light,
        fall: Rgb(190, 208, 230),
    };
    let (cloud, cover, wash) = match weather {
        Weather::Clear | Weather::Breeze => (Rgb(0, 0, 0), 0.0, 1.0),
        Weather::Rain => (Rgb(96, 106, 118).scale(bright), 0.6, 0.86),
        Weather::Storm => (Rgb(58, 64, 78).scale(bright), 0.8, 0.7),
        Weather::Snow => (Rgb(196, 204, 214).scale(bright), 0.65, 1.0),
    };
    pal.sky_top = pal.sky_top.mix(cloud, cover);
    pal.sky_low = pal.sky_low.mix(cloud, cover * 0.85);
    for color in [
        &mut pal.ground_far,
        &mut pal.ground_near,
        &mut pal.grass_far,
        &mut pal.grass_near,
    ] {
        *color = color.scale(wash);
    }
    if weather == Weather::Snow {
        let snow = Rgb(232, 238, 244).scale(bright.max(0.6));
        pal.ground_far = pal.ground_far.mix(snow, 0.6);
        pal.ground_near = pal.ground_near.mix(snow, 0.45);
        pal.grass_far = pal.grass_far.mix(snow, 0.3);
        pal.fall = snow;
    }
    pal
}

/// A repeatable number in 0.0..1.0 for any input, used to vary colour and scatter rain.
fn hash(v: f32) -> f32 {
    let x = (v * 12.9898).sin() * 43_758.547;
    x - x.floor()
}

/// Paints the meadow: sky, ground, every blade, the weather and the resident.
pub fn paint(field: &Field, cols: usize, rows: usize, look: Look) -> Canvas {
    let mut canvas = Canvas::new(cols, rows);
    let (cols, rows) = (canvas.cols(), canvas.rows());
    let pal = palette(look.time, field.weather());
    let horizon = field.region().horizon * rows as f32;
    for row in 0..rows {
        let y = row as f32;
        let bg = if y < horizon {
            pal.sky_top.mix(pal.sky_low, y / horizon.max(1.0))
        } else {
            pal.ground_far
                .mix(pal.ground_near, (y - horizon) / (rows as f32 - horizon).max(1.0))
        };
        canvas.fill_row(row, bg);
    }
    if matches!(field.weather(), Weather::Clear | Weather::Breeze) && horizon >= 3.0 {
        let disc = if look.ascii { 'O' } else { '●' };
        canvas.put(
            (cols as f32 * 0.78) as i32,
            (horizon * 0.3) as i32,
            disc,
            pal.light,
        );
    }

    let (sx, sy) = (
        cols as f32 * 2.0 / field.width(),
        rows as f32 * 4.0 / field.height(),
    );
    for blade in field.blades() {
        let color = pal
            .grass_far
            .mix(pal.grass_near, blade.depth)
            .scale(0.86 + 0.28 * hash(blade.x));
        let root = (blade.x * sx, blade.y * sy);
        let (mid, tip) = (blade.mid(), blade.tip());
        let (mid, tip) = ((mid.0 * sx, mid.1 * sy), (tip.0 * sx, tip.1 * sy));
        if look.ascii {
            stroke(&mut canvas, root, mid, color);
            stroke(&mut canvas, mid, tip, color);
            if blade.seeded && !blade.is_cut() {
                canvas.put((tip.0 / 2.0) as i32, (tip.1 / 4.0) as i32, '*', pal.seed);
            }
        } else {
            canvas.line(root, mid, color);
            canvas.line(mid, tip, color);
            if blade.seeded && !blade.is_cut() {
                canvas.dot(tip.0, tip.1, pal.seed);
                canvas.dot(tip.0, tip.1 - 1.0, pal.seed);
            }
        }
    }

    fall(&mut canvas, field, &pal, look);
    sprite(&mut canvas, field, look);
    canvas
}

/// One blade segment as leaning ASCII characters. Coordinates are in dots.
fn stroke(canvas: &mut Canvas, from: (f32, f32), to: (f32, f32), color: Rgb) {
    let lean = (to.0 - from.0).atan2(from.1 - to.1);
    let glyph = match lean {
        l if l.abs() < 0.25 => '|',
        l if l.abs() > 1.2 => '_',
        l if l > 0.0 => '/',
        _ => '\\',
    };
    for i in 0..=4 {
        let t = i as f32 / 4.0;
        let (x, y) = (from.0 + (to.0 - from.0) * t, from.1 + (to.1 - from.1) * t);
        if x >= 0.0 && y >= 0.0 {
            canvas.put((x / 2.0) as i32, (y / 4.0) as i32, glyph, color);
        }
    }
}

/// Rain or snow, placed from the field's clock so that it falls smoothly.
fn fall(canvas: &mut Canvas, field: &Field, pal: &Palette, look: Look) {
    let (cols, rows) = (canvas.cols() as f32, canvas.rows() as f32);
    let (per_drop, speed, snow) = match field.weather() {
        Weather::Rain => (36.0, 1.6, false),
        Weather::Storm => (16.0, 2.4, false),
        Weather::Snow => (30.0, 0.22, true),
        Weather::Clear | Weather::Breeze => return,
    };
    let wind = field.wind();
    let slant = wind.dir * wind.strength;
    let t = (field.time() % 3600.0) as f32;
    let glyph = match (snow, look.ascii, slant) {
        (true, true, _) => '.',
        (true, false, _) => '·',
        (false, _, s) if s.abs() < 0.3 => {
            if look.ascii {
                '|'
            } else {
                '│'
            }
        }
        (false, true, s) => {
            if s > 0.0 {
                '\\'
            } else {
                '/'
            }
        }
        (false, false, s) => {
            if s > 0.0 {
                '╲'
            } else {
                '╱'
            }
        }
    };
    for i in 0..(cols * rows / per_drop) as usize {
        let seed = i as f32;
        let y = (hash(seed + 0.37) * rows + t * rows * speed * (0.7 + 0.6 * hash(seed + 0.11))) % rows;
        let drift = if snow { (t * 0.8 + seed).sin() * 1.5 } else { 0.0 };
        let x = (hash(seed) * cols + slant * y * 0.9 + drift).rem_euclid(cols);
        canvas.put(x as i32, y as i32, glyph, pal.fall);
    }
}

fn coat(resident: &str) -> Rgb {
    match resident {
        "meerkat" | "pika" | "prairie dog" => Rgb(196, 158, 108),
        "dassie" | "marmot" | "quokka" => Rgb(134, 104, 78),
        "serval" => Rgb(214, 170, 84),
        "hedgehog" => Rgb(128, 96, 70),
        "red squirrel" => Rgb(184, 92, 48),
        "arctic fox" => Rgb(232, 234, 238),
        "fox" => Rgb(214, 112, 46),
        "armadillo" => Rgb(150, 146, 140),
        _ => Rgb(150, 120, 90),
    }
}

/// Draws the resident: two ears over a four-cell body with eyes at the end it is facing.
fn sprite(canvas: &mut Canvas, field: &Field, look: Look) {
    let resident: &Resident = field.resident();
    let coat = coat(field.region().resident);
    let dark = Rgb(24, 20, 18);
    let col = (resident.x / field.width() * canvas.cols() as f32) as i32 - 2;
    let feet = (resident.y / field.height() * canvas.rows() as f32) as i32;
    let row = if resident.hop > 2.0 { feet - 1 } else { feet };
    let right = resident.facing > 0.0;
    match resident.mood {
        Mood::Hidden => {
            let mound = if look.ascii {
                ['.', '-', '-', '.']
            } else {
                ['▁', '▂', '▂', '▁']
            };
            for (i, ch) in mound.into_iter().enumerate() {
                canvas.put(col + i as i32, feet, ch, Rgb(96, 72, 48));
            }
        }
        Mood::Curled => {
            let ball = if look.ascii {
                ['(', '#', '#', ')']
            } else {
                ['▟', '█', '█', '▙']
            };
            for (i, ch) in ball.into_iter().enumerate() {
                canvas.put(col + i as i32, feet, ch, coat);
            }
        }
        mood => {
            let eye = match mood {
                Mood::Petted => '^',
                Mood::Startled => 'O',
                _ if look.ascii => 'o',
                _ => '•',
            };
            let body = if right {
                [' ', ' ', eye, eye]
            } else {
                [eye, eye, ' ', ' ']
            };
            for (i, ch) in body.into_iter().enumerate() {
                canvas.put_on(col + i as i32, row, ch, dark, coat);
            }
            let (left_ear, right_ear) = if look.ascii { ('^', '^') } else { ('▗', '▖') };
            let ears = if right { col + 2 } else { col };
            canvas.put(ears, row - 1, left_ear, coat);
            canvas.put(ears + 1, row - 1, right_ear, coat);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use grass_core::{Pointer, RegionId};

    fn field(region: RegionId) -> Field {
        Field::new(region, 640.0, 320.0, 3)
    }

    fn is_braille(ch: char) -> bool {
        ('\u{2801}'..='\u{28ff}').contains(&ch)
    }

    #[test]
    fn dots_map_to_the_right_braille_bits() {
        let mut canvas = Canvas::new(2, 1);
        canvas.dot(0.0, 0.0, Rgb(1, 2, 3));
        canvas.dot(3.0, 3.0, Rgb(1, 2, 3));
        assert_eq!(canvas.to_plain(), "\u{2801}\u{2880}");
        canvas.dot(1.0, 0.0, Rgb(1, 2, 3));
        assert_eq!(canvas.to_plain(), "\u{2809}\u{2880}");
    }

    #[test]
    fn drawing_outside_the_canvas_is_ignored() {
        let mut canvas = Canvas::new(3, 2);
        canvas.dot(-1.0, 0.0, Rgb(0, 0, 0));
        canvas.dot(f32::NAN, 0.0, Rgb(0, 0, 0));
        canvas.dot(600.0, 800.0, Rgb(0, 0, 0));
        canvas.line((-50.0, -50.0), (1e9, 1e9), Rgb(0, 0, 0));
        canvas.put(-1, 0, 'x', Rgb(0, 0, 0));
        canvas.put(0, 9, 'x', Rgb(0, 0, 0));
        assert_eq!(canvas.to_plain().lines().count(), 2);
    }

    #[test]
    fn a_vertical_line_fills_one_dot_column() {
        let mut canvas = Canvas::new(1, 2);
        canvas.line((0.0, 0.0), (0.0, 7.0), Rgb(9, 9, 9));
        assert_eq!(canvas.to_plain(), "\u{2847}\n\u{2847}");
    }

    #[test]
    fn colour_codes_are_only_written_when_the_colour_changes() {
        let mut canvas = Canvas::new(3, 1);
        canvas.fill_row(0, Rgb(10, 20, 30));
        for col in 0..3 {
            canvas.put(col, 0, 'x', Rgb(200, 100, 50));
        }
        let ansi = canvas.to_ansi(4);
        assert!(ansi.starts_with("\x1b[5;1H"), "{ansi:?}");
        assert_eq!(ansi.matches("\x1b[48;2;10;20;30m").count(), 1);
        assert_eq!(ansi.matches("\x1b[38;2;200;100;50m").count(), 1);
        assert!(ansi.ends_with("xxx\x1b[0m"));
    }

    #[test]
    fn a_meadow_has_sky_above_and_grass_below() {
        let canvas = paint(&field(RegionId::Cotswolds), 80, 20, Look::default());
        let plain = canvas.to_plain();
        let lines: Vec<&str> = plain.lines().collect();
        assert_eq!((lines.len(), lines[0].chars().count()), (20, 80));
        assert!(!lines[0].chars().any(is_braille), "no grass in the sky");
        assert!(lines[19].chars().filter(|ch| is_braille(*ch)).count() > 60);
        assert!(plain.contains('●'), "a clear day has a sun");
    }

    #[test]
    fn the_resident_is_drawn_and_shows_how_it_feels() {
        let mut field = field(RegionId::Cotswolds);
        assert!(paint(&field, 80, 20, Look::default()).to_plain().contains("••"));
        let resident = field.resident();
        let lunge = Pointer {
            x: resident.x + 20.0,
            y: resident.y - 10.0,
            vx: 3000.0,
            ..Pointer::default()
        };
        field.step(1.0 / 60.0, Some(lunge));
        let plain = paint(&field, 80, 20, Look::default()).to_plain();
        assert!(
            plain.contains("▟██▙") && !plain.contains("••"),
            "a startled hedgehog is a ball"
        );
    }

    #[test]
    fn a_burrower_leaves_only_a_mound() {
        let mut field = field(RegionId::Highveld);
        let resident = field.resident();
        let lunge = Pointer {
            x: resident.x + 20.0,
            y: resident.y - 10.0,
            vx: 3000.0,
            ..Pointer::default()
        };
        field.step(1.0 / 60.0, Some(lunge));
        assert!(paint(&field, 80, 20, Look::default()).to_plain().contains("▁▂▂▁"));
    }

    #[test]
    fn ascii_mode_uses_only_ascii() {
        for weather in Weather::ALL {
            let mut field = field(RegionId::Plains);
            field.set_weather(weather);
            field.step(0.05, None);
            let look = Look {
                ascii: true,
                ..Look::default()
            };
            let plain = paint(&field, 80, 20, look).to_plain();
            assert!(plain.is_ascii(), "{weather:?}: {plain}");
        }
    }

    #[test]
    fn rain_and_snow_fall_and_clear_skies_do_not() {
        let count = |weather: Weather, glyphs: &[char]| {
            let mut field = field(RegionId::Mongolia);
            field.set_weather(weather);
            field.step(0.05, None);
            let plain = paint(&field, 80, 20, Look::default()).to_plain();
            plain.chars().filter(|ch| glyphs.contains(ch)).count()
        };
        assert!(count(Weather::Rain, &['│', '╲', '╱']) > 10);
        assert!(count(Weather::Storm, &['╲']) > count(Weather::Rain, &['│', '╲', '╱']));
        assert!(count(Weather::Snow, &['·']) > 10);
        assert_eq!(count(Weather::Clear, &['│', '╲', '╱', '·']), 0);
    }

    #[test]
    fn night_is_darker_than_day() {
        let brightness = |time: TimeOfDay| {
            let pal = palette(time, Weather::Clear);
            u32::from(pal.grass_near.0) + u32::from(pal.grass_near.1) + u32::from(pal.grass_near.2)
        };
        assert!(brightness(TimeOfDay::Night) * 2 < brightness(TimeOfDay::Day));
        assert_eq!(TimeOfDay::Night.next().next(), TimeOfDay::Day);
    }
}
