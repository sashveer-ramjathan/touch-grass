//! The animal that lives in a region, and how it reacts to you.
//!
//! It wanders on its own, comes over to a hand that keeps still, enjoys being stroked, keeps its
//! distance from shears, and startles at sudden movement in the way its species does.

use crate::field::{Pointer, StepEvents, TICK, Tool};
use crate::region::{Region, Startle};
use crate::rng::Rng;

const WALK: f32 = 45.0;
const RUN: f32 = 420.0;
/// How close to the edge of the field it will go.
const MARGIN: f32 = 24.0;
/// The deepest row of grass that stands behind the resident; nearer rows are drawn in front of it.
pub const BEHIND_ROW: u8 = 6;
/// Its middle is this far above its feet.
pub const BODY_UP: f32 = 10.0;
const SCARE_REACH: f32 = 90.0;
const SCARE_SPEED: f32 = 900.0;
const CUT_SCARE_REACH: f32 = 60.0;
const PET_REACH: f32 = 30.0;
const PET_MAX_SPEED: f32 = 500.0;
const STROKE_SECS: f32 = 0.8;
const CURIOUS_REACH: f32 = 220.0;
const CURIOUS_MAX_SPEED: f32 = 150.0;
const CURIOUS_AFTER_SECS: f32 = 1.0;
const SHY_DISTANCE: f32 = 130.0;
/// After a fright it cannot be startled again for this long.
const CALM_SECS: f32 = 1.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Mood {
    Idle,
    Wander,
    /// Walking over to a hand that is keeping still.
    Curious,
    Petted,
    /// Running: away for most animals, onto your hand for the ones that pounce.
    Startled,
    Curled,
    /// Down a burrow.
    Hidden,
}

impl Mood {
    pub fn slug(self) -> &'static str {
        match self {
            Mood::Idle => "idle",
            Mood::Wander => "wandering",
            Mood::Curious => "curious",
            Mood::Petted => "happy",
            Mood::Startled => "startled",
            Mood::Curled => "curled up",
            Mood::Hidden => "hiding",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Resident {
    /// Where its feet are, in field units.
    pub x: f32,
    pub y: f32,
    /// 1.0 when it faces right, -1.0 when it faces left.
    pub facing: f32,
    pub mood: Mood,
    /// How far off the ground its walk has bounced it.
    pub hop: f32,
    kind: Startle,
    max_x: f32,
    timer: f32,
    calm: f32,
    target: f32,
    speed: f32,
    dwell: f32,
    stroke: f32,
    gait: f32,
    rng: Rng,
}

impl Resident {
    pub(crate) fn new(region: &Region, width: f32, height: f32, seed: u64) -> Self {
        let horizon = height * region.horizon;
        let max_x = (width - MARGIN).max(MARGIN);
        let mut rng = Rng::new(seed ^ 0x05EE_DCA7);
        Self {
            x: (width * 0.7).clamp(MARGIN, max_x),
            y: horizon + (height - horizon) * 0.72,
            facing: -1.0,
            mood: Mood::Idle,
            hop: 0.0,
            kind: region.startle,
            max_x,
            timer: rng.range(1.5, 4.0),
            calm: 0.0,
            target: 0.0,
            speed: WALK,
            dwell: 0.0,
            stroke: 0.0,
            gait: 0.0,
            rng,
        }
    }

    /// Advances by one fixed tick.
    pub(crate) fn step(&mut self, pointer: Option<&Pointer>, events: &mut StepEvents) {
        self.timer -= TICK;
        self.calm = (self.calm - TICK).max(0.0);
        match self.mood {
            Mood::Hidden => {
                if self.timer <= 0.0 {
                    self.x = self.somewhere_away_from(pointer);
                    self.recover();
                }
                return;
            }
            Mood::Curled => {
                if self.timer <= 0.0 {
                    self.recover();
                }
                return;
            }
            Mood::Startled => {
                if self.walk() {
                    if let Some(pointer) = pointer {
                        self.facing = if pointer.x < self.x { -1.0 } else { 1.0 };
                    }
                    self.recover();
                }
                return;
            }
            Mood::Idle | Mood::Wander | Mood::Curious | Mood::Petted => {}
        }
        match pointer {
            Some(pointer) => self.react(pointer, events),
            None => {
                self.dwell = 0.0;
                if matches!(self.mood, Mood::Curious | Mood::Petted) {
                    self.settle();
                }
            }
        }
        match self.mood {
            Mood::Idle if self.timer <= 0.0 => {
                self.target = (self.x + self.rng.range(-200.0, 200.0)).clamp(MARGIN, self.max_x);
                self.speed = WALK;
                self.mood = Mood::Wander;
            }
            Mood::Wander => {
                if self.walk() {
                    self.settle();
                }
            }
            Mood::Curious => {
                self.walk();
            }
            _ => {}
        }
    }

    fn react(&mut self, pointer: &Pointer, events: &mut StepEvents) {
        let dx = pointer.x - self.x;
        let dist = dx.hypot(pointer.y - (self.y - BODY_UP));
        let speed = pointer.vx.hypot(pointer.vy);

        let cutting = pointer.tool == Tool::Shears && pointer.down && dist < CUT_SCARE_REACH;
        let sudden = dist < SCARE_REACH && speed > SCARE_SPEED;
        if self.kind != Startle::Friendly && self.calm <= 0.0 && (sudden || cutting) {
            self.startle(pointer, events);
            return;
        }

        if pointer.down && pointer.tool == Tool::Hand && dist < PET_REACH && speed < PET_MAX_SPEED {
            self.mood = Mood::Petted;
            self.hop = 0.0;
            self.stroke += TICK;
            if self.stroke >= STROKE_SECS {
                self.stroke -= STROKE_SECS;
                events.pets += 1;
            }
            return;
        }
        if self.mood == Mood::Petted {
            self.settle();
        }

        if pointer.tool == Tool::Shears {
            self.dwell = 0.0;
            if dist < SHY_DISTANCE {
                self.target = self.away_from(pointer.x, SHY_DISTANCE * 1.3);
                self.speed = WALK * 2.0;
                self.mood = Mood::Wander;
            } else if self.mood == Mood::Curious {
                self.settle();
            }
            return;
        }

        let near_enough = dist < CURIOUS_REACH || self.kind == Startle::Friendly;
        self.dwell = if near_enough && speed < CURIOUS_MAX_SPEED {
            self.dwell + TICK
        } else {
            0.0
        };
        if self.dwell > CURIOUS_AFTER_SECS {
            // Stop just short of the hand, on the side it came from.
            let side = if dx < 0.0 { 1.0 } else { -1.0 };
            self.target = (pointer.x + side * 18.0).clamp(MARGIN, self.max_x);
            self.speed = WALK;
            self.mood = Mood::Curious;
        } else if self.mood == Mood::Curious {
            self.settle();
        }
    }

    fn startle(&mut self, pointer: &Pointer, events: &mut StepEvents) {
        self.dwell = 0.0;
        self.stroke = 0.0;
        self.hop = 0.0;
        // A pounce is play, not fear, so it does not count against you.
        if self.kind != Startle::Pounce {
            events.startled += 1;
        }
        match self.kind {
            Startle::Burrow => {
                self.mood = Mood::Hidden;
                self.timer = 3.0;
            }
            Startle::Curl => {
                self.mood = Mood::Curled;
                self.timer = 2.5;
            }
            Startle::Pounce => {
                self.mood = Mood::Startled;
                self.target = pointer.x.clamp(MARGIN, self.max_x);
                self.speed = RUN;
            }
            Startle::Bound => {
                self.mood = Mood::Startled;
                self.target = self.away_from(pointer.x, 260.0);
                self.speed = RUN;
            }
            Startle::Friendly => self.settle(),
        }
    }

    /// A spot `distance` from `from`, on our side of it if the field has room there.
    fn away_from(&self, from: f32, distance: f32) -> f32 {
        let side = if self.x < from { -1.0 } else { 1.0 };
        let fits = |x: f32| (MARGIN..=self.max_x).contains(&x);
        let (near_side, far_side) = (from + side * distance, from - side * distance);
        if fits(near_side) {
            near_side
        } else if fits(far_side) {
            far_side
        } else {
            near_side.clamp(MARGIN, self.max_x)
        }
    }

    fn somewhere_away_from(&mut self, pointer: Option<&Pointer>) -> f32 {
        let mut x = self.x;
        for _ in 0..8 {
            x = self.rng.range(MARGIN, self.max_x);
            if pointer.is_none_or(|pointer| (pointer.x - x).abs() > 200.0) {
                break;
            }
        }
        x
    }

    /// Moves towards the target. Returns true on arrival.
    fn walk(&mut self) -> bool {
        let step = self.speed * TICK;
        let gap = self.target - self.x;
        if gap.abs() <= step {
            self.x = self.target;
            self.hop = 0.0;
            return true;
        }
        self.facing = gap.signum();
        self.x += self.facing * step;
        self.gait += step * 0.25;
        self.hop = self.gait.sin().abs() * 4.0;
        false
    }

    fn settle(&mut self) {
        self.mood = Mood::Idle;
        self.hop = 0.0;
        self.timer = self.rng.range(1.5, 4.0);
    }

    /// Settles after a fright, with a moment in which it cannot be frightened again.
    fn recover(&mut self) {
        self.settle();
        self.calm = CALM_SECS;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::region::RegionId;

    const WIDTH: f32 = 800.0;

    fn resident(region: RegionId) -> Resident {
        Resident::new(region.region(), WIDTH, 300.0, 9)
    }

    /// A still, hovering hand `dx` to the side of the animal's middle.
    fn hand(resident: &Resident, dx: f32) -> Pointer {
        Pointer {
            x: resident.x + dx,
            y: resident.y - BODY_UP,
            ..Pointer::default()
        }
    }

    fn run(resident: &mut Resident, seconds: f32, pointer: Option<Pointer>) -> StepEvents {
        let mut events = StepEvents::default();
        for _ in 0..(seconds / TICK).round() as u32 {
            resident.step(pointer.as_ref(), &mut events);
        }
        events
    }

    #[test]
    fn left_alone_it_wanders_and_stays_in_the_field() {
        let mut resident = resident(RegionId::Cotswolds);
        let start = resident.x;
        let (mut moved, mut events) = (false, StepEvents::default());
        for _ in 0..(120.0 / TICK) as u32 {
            resident.step(None, &mut events);
            assert!((MARGIN..=WIDTH - MARGIN).contains(&resident.x), "{}", resident.x);
            moved |= (resident.x - start).abs() > 30.0;
        }
        assert!(moved);
        assert_eq!(events, StepEvents::default());
    }

    #[test]
    fn the_same_seed_walks_the_same_path() {
        let (mut a, mut b) = (resident(RegionId::Mara), resident(RegionId::Mara));
        run(&mut a, 30.0, None);
        run(&mut b, 30.0, None);
        assert_eq!(a, b);
    }

    #[test]
    fn a_burrower_dives_and_comes_up_somewhere_else() {
        let mut resident = resident(RegionId::Highveld);
        let lunge = Pointer {
            vx: 2000.0,
            ..hand(&resident, 20.0)
        };
        assert_eq!(run(&mut resident, TICK, Some(lunge)).startled, 1);
        assert_eq!(resident.mood, Mood::Hidden);
        let still = Pointer { vx: 0.0, ..lunge };
        run(&mut resident, 3.1, Some(still));
        assert_ne!(resident.mood, Mood::Hidden);
        assert!((resident.x - still.x).abs() > 200.0, "{}", resident.x);
    }

    #[test]
    fn a_hiding_animal_cannot_be_stroked() {
        let mut resident = resident(RegionId::Highveld);
        let lunge = Pointer {
            vx: 2000.0,
            ..hand(&resident, 0.0)
        };
        run(&mut resident, TICK, Some(lunge));
        let stroke = Pointer {
            vx: 0.0,
            down: true,
            ..lunge
        };
        assert_eq!(run(&mut resident, 2.0, Some(stroke)).pets, 0);
    }

    #[test]
    fn a_hedgehog_curls_up_on_the_spot() {
        let mut resident = resident(RegionId::Cotswolds);
        let (start, lunge) = (
            resident.x,
            Pointer {
                vx: -2000.0,
                ..hand(&resident, -30.0)
            },
        );
        run(&mut resident, 2.0, Some(lunge));
        assert_eq!((resident.mood, resident.x), (Mood::Curled, start));
        run(&mut resident, 0.6, None);
        assert_ne!(resident.mood, Mood::Curled);
    }

    #[test]
    fn a_squirrel_bounds_away_and_is_startled_once() {
        let mut resident = resident(RegionId::Scotland);
        let lunge = Pointer {
            vx: 2000.0,
            ..hand(&resident, 20.0)
        };
        let events = run(&mut resident, 1.5, Some(lunge));
        assert_eq!(events.startled, 1);
        assert!((resident.x - lunge.x).abs() >= 200.0, "{}", resident.x);
    }

    #[test]
    fn a_serval_pounces_on_your_hand_and_it_is_not_a_fright() {
        let mut resident = resident(RegionId::Mara);
        let lunge = Pointer {
            vy: 1500.0,
            ..hand(&resident, 60.0)
        };
        let events = run(&mut resident, 0.5, Some(lunge));
        assert_eq!(events.startled, 0);
        assert!((resident.x - lunge.x).abs() < 1.0, "{}", resident.x);
    }

    #[test]
    fn a_quokka_is_afraid_of_nothing() {
        let mut resident = resident(RegionId::Rottnest);
        let lunge = Pointer {
            vx: 5000.0,
            down: true,
            tool: Tool::Shears,
            ..hand(&resident, 10.0)
        };
        let events = run(&mut resident, 2.0, Some(lunge));
        assert_eq!(events.startled, 0);
        assert!(!matches!(
            resident.mood,
            Mood::Hidden | Mood::Curled | Mood::Startled
        ));
    }

    #[test]
    fn it_comes_over_to_a_hand_that_keeps_still() {
        let mut resident = resident(RegionId::Alps);
        let still = hand(&resident, -150.0);
        run(&mut resident, 5.0, Some(still));
        assert_eq!(resident.mood, Mood::Curious);
        assert!((resident.x - still.x).abs() < 30.0, "{}", resident.x);
        run(&mut resident, TICK, None);
        assert_eq!(resident.mood, Mood::Idle);
    }

    #[test]
    fn a_moving_hand_does_not_draw_it_over() {
        let mut resident = resident(RegionId::Alps);
        let start = resident.x;
        let passing = Pointer {
            vx: 300.0,
            ..hand(&resident, -150.0)
        };
        run(&mut resident, 1.4, Some(passing));
        assert_eq!((resident.mood, resident.x), (Mood::Idle, start));
    }

    #[test]
    fn stroking_it_counts_strokes() {
        let mut resident = resident(RegionId::Hokkaido);
        let stroke = Pointer {
            down: true,
            ..hand(&resident, 0.0)
        };
        assert_eq!(run(&mut resident, 2.0, Some(stroke)).pets, 2);
        assert_eq!(resident.mood, Mood::Petted);
        let hover = Pointer {
            down: false,
            ..stroke
        };
        run(&mut resident, TICK, Some(hover));
        assert_ne!(resident.mood, Mood::Petted);
    }

    #[test]
    fn it_keeps_its_distance_from_shears() {
        let mut resident = resident(RegionId::Mongolia);
        let shears = Pointer {
            tool: Tool::Shears,
            ..hand(&resident, 0.0)
        };
        let events = run(&mut resident, 5.0, Some(shears));
        assert!((resident.x - shears.x).abs() >= 100.0, "{}", resident.x);
        assert_eq!(events.startled, 0, "held shears make it wary, not frightened");
        let cutting = Pointer {
            down: true,
            ..hand(&resident, 10.0)
        };
        let cutting = Pointer {
            tool: Tool::Shears,
            ..cutting
        };
        assert_eq!(run(&mut resident, TICK, Some(cutting)).startled, 1);
    }
}
