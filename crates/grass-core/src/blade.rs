//! One blade of grass: a two-segment spring.
//!
//! The lower half follows the forces on the blade. The upper half follows the lower half a moment
//! later, which is what makes the tip whip through after the base has moved.

use crate::rng::Rng;

#[derive(Debug, Clone, PartialEq)]
pub struct Blade {
    /// Where the blade is rooted.
    pub x: f32,
    pub y: f32,
    /// Full-grown length.
    pub height: f32,
    /// Half-width at the root.
    pub width: f32,
    /// Depth row, 0 at the horizon.
    pub row: u8,
    /// 0.0 at the horizon, 1.0 nearest the viewer.
    pub depth: f32,
    /// Lean of the lower half, in radians from upright.
    pub angle: f32,
    /// The upper half's delayed copy of `angle`.
    pub tip_lag: f32,
    /// 1.0 when full grown; less after being cut.
    pub len: f32,
    /// 1.0 normally; rises when watered.
    pub vigour: f32,
    /// How pressed-flat the blade is, 0.0 to 1.0, and which way.
    pub flat: f32,
    pub flat_dir: f32,
    /// The push from whatever is touching it right now.
    pub press: f32,
    /// The lean it rests at.
    pub curl: f32,
    /// How much the tip arches over.
    pub arch: f32,
    /// Carries a seed head.
    pub seeded: bool,
    pub(crate) phase: f32,
    pub(crate) vel: f32,
    pub(crate) tip_vel: f32,
    pub(crate) touched: bool,
    /// The tick at which a cut blade starts growing back.
    pub(crate) regrow_at: u64,
}

impl Blade {
    pub(crate) fn new(x: f32, y: f32, height: f32, width: f32, row: u8, depth: f32, rng: &mut Rng) -> Self {
        Self {
            x,
            y,
            height,
            width,
            row,
            depth,
            angle: 0.0,
            tip_lag: 0.0,
            len: 1.0,
            vigour: 1.0,
            flat: 0.0,
            flat_dir: 1.0,
            press: 0.0,
            curl: rng.range(-0.2, 0.2),
            arch: rng.range(-0.55, 0.55),
            seeded: false,
            phase: rng.range(0.0, std::f32::consts::TAU),
            vel: 0.0,
            tip_vel: 0.0,
            touched: false,
            regrow_at: 0,
        }
    }

    /// Advances the springs by one fixed tick towards `target`.
    pub(crate) fn integrate(&mut self, target: f32, stiffness: f32) {
        // Constants are tuned for the 120 Hz tick in `field::TICK`.
        const K: f32 = 0.5;
        self.vel += ((target - self.angle) * 0.14 * stiffness - self.vel * 0.2) * K;
        self.angle += self.vel * K;
        self.tip_vel += ((self.angle - self.tip_lag) * 0.2 - self.tip_vel * 0.24) * K;
        self.tip_lag += self.tip_vel * K;
    }

    /// Current length, after cutting and watering.
    pub fn length(&self) -> f32 {
        self.height * self.len * self.vigour
    }

    /// Lean of the upper half, in radians from upright.
    pub fn tip_angle(&self) -> f32 {
        self.tip_lag * 1.55 + (self.tip_lag - self.angle) * 0.9 + self.arch * self.len
    }

    /// The joint between the two halves.
    pub fn mid(&self) -> (f32, f32) {
        let reach = self.length() * 0.55;
        (
            self.x + self.angle.sin() * reach,
            self.y - self.angle.cos() * reach,
        )
    }

    pub fn tip(&self) -> (f32, f32) {
        let (mx, my) = self.mid();
        let (reach, lean) = (self.length() * 0.5, self.tip_angle());
        (mx + lean.sin() * reach, my - lean.cos() * reach)
    }

    pub fn is_cut(&self) -> bool {
        self.len < 0.97
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn blade() -> Blade {
        let mut blade = Blade::new(100.0, 200.0, 40.0, 2.0, 5, 0.5, &mut Rng::new(1));
        blade.curl = 0.0;
        blade.arch = 0.0;
        blade
    }

    #[test]
    fn an_upright_blade_points_straight_up() {
        let blade = blade();
        let (mx, my) = blade.mid();
        let (tx, ty) = blade.tip();
        assert!((mx - 100.0).abs() < 1e-4 && (tx - 100.0).abs() < 1e-4);
        assert!((my - 178.0).abs() < 1e-3 && (ty - 158.0).abs() < 1e-3);
    }

    #[test]
    fn it_settles_on_its_target() {
        let mut blade = blade();
        for _ in 0..600 {
            blade.integrate(0.4, 1.0);
        }
        assert!((blade.angle - 0.4).abs() < 1e-3, "{}", blade.angle);
        assert!((blade.tip_lag - 0.4).abs() < 1e-3, "{}", blade.tip_lag);
    }

    #[test]
    fn the_tip_lags_behind_the_base() {
        let mut blade = blade();
        for _ in 0..6 {
            blade.integrate(0.8, 1.0);
        }
        assert!(
            blade.angle > blade.tip_lag,
            "base {} tip {}",
            blade.angle,
            blade.tip_lag
        );
    }

    #[test]
    fn stiffer_grass_moves_sooner() {
        let (mut soft, mut stiff) = (blade(), blade());
        for _ in 0..4 {
            soft.integrate(0.5, 0.7);
            stiff.integrate(0.5, 1.4);
        }
        assert!(stiff.angle > soft.angle);
    }

    #[test]
    fn a_cut_blade_is_shorter() {
        let mut blade = blade();
        blade.len = 0.25;
        assert!(blade.is_cut());
        assert!((blade.length() - 10.0).abs() < 1e-4);
    }
}
