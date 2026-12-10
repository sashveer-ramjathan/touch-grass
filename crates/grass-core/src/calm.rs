//! The calm meter: slow, steady movement through the grass fills it, and thrashing drains it. Filling
//! it is a deep breath, which is what the whole thing is for, so it pays more than anything else.
//!
//! It belongs to a sitting, not to the saved progress: it starts empty each time the meadow opens.

/// Seconds of slow, steady movement that fill the meter.
const FILL_SECS: f32 = 30.0;
/// Seconds of thrashing that empty a full meter.
const DRAIN_SECS: f32 = 4.0;
/// The hand has to be moving at least this fast, in field units a second, to count as brushing.
const SLOWEST: f32 = 40.0;
/// Above this it is no longer slow, though it does no harm yet.
const STEADIEST: f32 = 520.0;
/// From this speed the hand is thrashing.
const THRASHING: f32 = 1400.0;
/// A stalled host must not fill the meter in one step.
const LONGEST_STEP: f32 = 0.25;

#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Calm {
    level: f32,
}

impl Calm {
    /// How full the meter is, 0.0 to 1.0.
    pub fn level(self) -> f32 {
        self.level
    }

    /// Advances by `dt` seconds with the hand moving at `speed` field units a second (`None` when it
    /// is not in the grass). Returns true when the meter fills: a deep breath. It then starts again.
    pub fn step(&mut self, dt: f32, speed: Option<f32>) -> bool {
        if !dt.is_finite() || dt <= 0.0 {
            return false;
        }
        let dt = dt.min(LONGEST_STEP);
        match speed {
            Some(speed) if (SLOWEST..=STEADIEST).contains(&speed) => self.level += dt / FILL_SECS,
            Some(speed) if speed >= THRASHING => self.level -= dt / DRAIN_SECS,
            _ => {}
        }
        self.level = self.level.clamp(0.0, 1.0);
        if self.level >= 1.0 {
            self.level = 0.0;
            true
        } else {
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FRAME: f32 = 1.0 / 60.0;

    /// Steps for `seconds` at one speed and returns how many deep breaths that was.
    fn run(calm: &mut Calm, seconds: f32, speed: Option<f32>) -> u32 {
        (0..(seconds / FRAME).round() as u32)
            .filter(|_| calm.step(FRAME, speed))
            .count() as u32
    }

    #[test]
    fn slow_steady_movement_fills_it_in_about_half_a_minute() {
        let mut calm = Calm::default();
        assert_eq!(run(&mut calm, FILL_SECS - 1.0, Some(200.0)), 0);
        assert!(calm.level() > 0.9);
        assert_eq!(run(&mut calm, 2.0, Some(200.0)), 1);
        assert!(calm.level() < 0.1, "it starts again after a breath");
    }

    #[test]
    fn a_still_or_absent_hand_neither_fills_nor_drains() {
        let mut calm = Calm::default();
        run(&mut calm, 10.0, Some(200.0));
        let level = calm.level();
        run(&mut calm, 10.0, Some(0.0));
        run(&mut calm, 10.0, None);
        run(&mut calm, 10.0, Some(900.0));
        assert_eq!(calm.level(), level);
    }

    #[test]
    fn thrashing_empties_it_much_faster_than_it_fills() {
        let mut calm = Calm::default();
        run(&mut calm, 20.0, Some(200.0));
        assert_eq!(run(&mut calm, DRAIN_SECS, Some(3000.0)), 0);
        assert_eq!(calm.level(), 0.0);
    }

    #[test]
    fn a_stalled_host_cannot_buy_a_breath_with_one_long_step() {
        let mut calm = Calm::default();
        assert!(!calm.step(1000.0, Some(200.0)));
        assert!(calm.level() <= LONGEST_STEP / FILL_SECS + f32::EPSILON);
        assert!(!calm.step(f32::NAN, Some(200.0)));
        assert!(!calm.step(-1.0, Some(200.0)));
    }
}
