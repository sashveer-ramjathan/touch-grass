//! Draws a field as plain text: one character per terminal cell.

use grass_core::Field;

/// Renders `field` into `rows` lines of at most `cols` characters.
pub fn render(field: &Field, cols: usize, rows: usize) -> String {
    let (cols, rows) = (cols.max(1), rows.max(1));
    let mut grid = vec![' '; cols * rows];
    let (sx, sy) = (cols as f32 / field.width(), rows as f32 / field.height());
    let mut put = |x: f32, y: f32, glyph: char| {
        if x < 0.0 || y < 0.0 {
            return;
        }
        let (cx, cy) = ((x * sx) as usize, (y * sy) as usize);
        if cx < cols && cy < rows {
            grid[cy * cols + cx] = glyph;
        }
    };
    // Blades come far to near, so nearer grass overwrites what is behind it.
    for blade in field.blades() {
        let root = (blade.x, blade.y);
        if blade.is_cut() {
            put(root.0, root.1 - 1.0, ',');
            continue;
        }
        let (mid, tip) = (blade.mid(), blade.tip());
        stroke(&mut put, root, mid);
        stroke(&mut put, mid, tip);
        if blade.seeded {
            put(tip.0, tip.1, '*');
        }
    }
    let lines: Vec<String> = grid
        .chunks(cols)
        .map(|line| line.iter().collect::<String>().trim_end().to_owned())
        .collect();
    lines.join("\n")
}

fn stroke(put: &mut impl FnMut(f32, f32, char), from: (f32, f32), to: (f32, f32)) {
    let glyph = glyph(to.0 - from.0, from.1 - to.1);
    for i in 0..=4 {
        let t = i as f32 / 4.0;
        put(from.0 + (to.0 - from.0) * t, from.1 + (to.1 - from.1) * t, glyph);
    }
}

/// The character that leans the way a segment does. `up` is positive towards the top of the screen.
fn glyph(right: f32, up: f32) -> char {
    let lean = right.atan2(up);
    match lean {
        l if l.abs() < 0.25 => '|',
        l if l.abs() > 1.2 => '_',
        l if l > 0.0 => '/',
        _ => '\\',
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use grass_core::{Pointer, RegionId, Tool, Weather};

    fn count(text: &str, glyph: char) -> usize {
        text.chars().filter(|c| *c == glyph).count()
    }

    fn settle(field: &mut Field, seconds: f32, pointer: Option<Pointer>) {
        for _ in 0..(seconds * 60.0) as u32 {
            field.step(1.0 / 60.0, pointer);
        }
    }

    #[test]
    fn glyphs_lean_the_right_way() {
        assert_eq!(glyph(0.0, 1.0), '|');
        assert_eq!(glyph(1.0, 1.0), '/');
        assert_eq!(glyph(-1.0, 1.0), '\\');
        assert_eq!(glyph(1.0, 0.05), '_');
    }

    #[test]
    fn the_frame_has_the_requested_size_and_an_empty_sky() {
        let field = Field::new(RegionId::Cotswolds, 640.0, 320.0, 3);
        let text = render(&field, 80, 20);
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(text.split('\n').count(), 20);
        assert!(lines.iter().all(|line| line.chars().count() <= 80));
        assert!(lines[0].is_empty() && lines[1].is_empty(), "sky should be empty");
        assert!(
            lines.last().unwrap().chars().count() > 60,
            "the foreground should be full of grass"
        );
    }

    #[test]
    fn a_storm_leans_the_picture_downwind() {
        let mut field = Field::new(RegionId::Plains, 640.0, 320.0, 3);
        field.set_weather(Weather::Storm);
        settle(&mut field, 3.0, None);
        let text = render(&field, 80, 20);
        assert!(count(&text, '/') > 3 * count(&text, '\\'), "{text}");
    }

    #[test]
    fn cut_grass_shows_as_stubble() {
        let mut field = Field::new(RegionId::Cotswolds, 640.0, 320.0, 3);
        assert_eq!(count(&render(&field, 80, 20), ','), 0);
        let shears = Pointer {
            x: 320.0,
            y: 280.0,
            down: true,
            tool: Tool::Shears,
            ..Pointer::default()
        };
        settle(&mut field, 0.1, Some(shears));
        assert!(count(&render(&field, 80, 20), ',') > 0);
    }

    #[test]
    fn tiny_sizes_do_not_panic() {
        let field = Field::new(RegionId::Alps, 10.0, 10.0, 1);
        assert!(render(&field, 0, 0).chars().count() <= 1);
    }
}
