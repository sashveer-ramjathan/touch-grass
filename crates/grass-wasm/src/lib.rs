//! The core, exposed to JavaScript for the VS Code webview and the IntelliJ browser panel.
//!
//! The page owns the canvas and the GPU; this crate owns the simulation. Each frame the page calls
//! [`Meadow::step`] and then [`Meadow::blades`], which returns every blade as [`STRIDE`] numbers.

use grass_core::{Blade, Field, Mood, Pointer, RegionId, Tool, Weather};
use wasm_bindgen::prelude::*;

/// Numbers per blade in [`Meadow::blades`]:
/// root x, root y, joint x, joint y, tip x, tip y, half-width, and row plus flags.
pub const STRIDE: usize = 8;
/// Added to the last number of a blade that carries a seed head.
pub const FLAG_SEEDED: f32 = 16.0;
/// Added to the last number of a blade that has been cut.
pub const FLAG_CUT: f32 = 32.0;

#[wasm_bindgen]
pub struct Meadow {
    field: Field,
    pointer: Option<Pointer>,
}

#[wasm_bindgen]
impl Meadow {
    /// Grows a meadow. Throws if the region is not one of the known slugs.
    #[wasm_bindgen(constructor)]
    pub fn new(region: &str, width: f32, height: f32, seed: u32) -> Result<Meadow, JsError> {
        Self::grow(region, width, height, seed)
            .ok_or_else(|| JsError::new(&format!("unknown region '{region}'")))
    }

    /// Advances by `dt` seconds. Returns how many blades the pointer newly touched.
    pub fn step(&mut self, dt: f32) -> u32 {
        self.field.step(dt, self.pointer).brushed
    }

    /// Moves the pointer. Position is in field units, speed in units per second.
    /// `tool` is "hand", "shears" or "water"; anything else is treated as a hand.
    #[wasm_bindgen(js_name = setPointer)]
    pub fn set_pointer(&mut self, x: f32, y: f32, vx: f32, vy: f32, down: bool, tool: &str) {
        let tool = Tool::from_slug(tool).unwrap_or_default();
        self.pointer = Some(Pointer {
            x,
            y,
            vx,
            vy,
            down,
            tool,
        });
    }

    /// The pointer has left the meadow.
    #[wasm_bindgen(js_name = clearPointer)]
    pub fn clear_pointer(&mut self) {
        self.pointer = None;
    }

    /// Sets the weather by slug. Returns false, and changes nothing, for an unknown one.
    #[wasm_bindgen(js_name = setWeather)]
    pub fn set_weather(&mut self, weather: &str) -> bool {
        match Weather::from_slug(weather) {
            Some(weather) => {
                self.field.set_weather(weather);
                true
            }
            None => false,
        }
    }

    /// Positive blows left to right, negative right to left.
    #[wasm_bindgen(js_name = setWindDir)]
    pub fn set_wind_dir(&mut self, dir: f32) {
        self.field.set_wind_dir(dir);
    }

    #[wasm_bindgen(js_name = bladeCount)]
    pub fn blade_count(&self) -> usize {
        self.field.blades().len()
    }

    /// Every blade, far to near, as a `Float32Array` of [`STRIDE`] numbers each.
    pub fn blades(&self) -> Vec<f32> {
        pack(self.field.blades())
    }

    /// The resident animal as five numbers: x and y of its feet, facing (1 right, -1 left), how far
    /// its walk has bounced it off the ground, and its mood (0 idle, 1 wandering, 2 curious,
    /// 3 being stroked, 4 startled, 5 curled up, 6 hiding).
    pub fn resident(&self) -> Vec<f32> {
        let resident = self.field.resident();
        let mood = match resident.mood {
            Mood::Idle => 0.0,
            Mood::Wander => 1.0,
            Mood::Curious => 2.0,
            Mood::Petted => 3.0,
            Mood::Startled => 4.0,
            Mood::Curled => 5.0,
            Mood::Hidden => 6.0,
        };
        vec![resident.x, resident.y, resident.facing, resident.hop, mood]
    }
}

impl Meadow {
    fn grow(region: &str, width: f32, height: f32, seed: u32) -> Option<Meadow> {
        let region = RegionId::from_slug(region)?;
        Some(Meadow {
            field: Field::new(region, width, height, u64::from(seed)),
            pointer: None,
        })
    }
}

/// The version of the simulation core.
#[wasm_bindgen]
pub fn version() -> String {
    grass_core::VERSION.to_owned()
}

/// Every region slug, in picker order.
#[wasm_bindgen]
pub fn regions() -> Vec<String> {
    RegionId::ALL.iter().map(|id| id.slug().to_owned()).collect()
}

fn pack(blades: &[Blade]) -> Vec<f32> {
    let mut out = Vec::with_capacity(blades.len() * STRIDE);
    for blade in blades {
        let ((mx, my), (tx, ty)) = (blade.mid(), blade.tip());
        let mut tag = f32::from(blade.row);
        if blade.seeded {
            tag += FLAG_SEEDED;
        }
        if blade.is_cut() {
            tag += FLAG_CUT;
        }
        out.extend_from_slice(&[blade.x, blade.y, mx, my, tx, ty, blade.width, tag]);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blades_are_packed_eight_numbers_each() {
        let meadow = Meadow::grow("cotswolds", 400.0, 300.0, 1).unwrap();
        let packed = meadow.blades();
        assert_eq!(packed.len(), meadow.blade_count() * STRIDE);
        assert!(packed.iter().all(|value| value.is_finite()));
        let first = &meadow.field.blades()[0];
        assert_eq!(&packed[..2], &[first.x, first.y]);
    }

    #[test]
    fn flags_ride_on_the_row_number() {
        let mut meadow = Meadow::grow("plains", 400.0, 300.0, 1).unwrap();
        meadow.set_pointer(200.0, 250.0, 0.0, 0.0, true, "shears");
        meadow.step(1.0 / 60.0);
        let packed = meadow.blades();
        let tags: Vec<f32> = packed.chunks(STRIDE).map(|blade| blade[7]).collect();
        assert!(tags.iter().any(|tag| *tag >= FLAG_CUT), "something should be cut");
        assert!(
            tags.iter().any(|tag| *tag % FLAG_CUT >= FLAG_SEEDED),
            "the plains have seed heads"
        );
        assert!(
            tags.iter().all(|tag| tag % FLAG_SEEDED < 9.0),
            "the row survives the flags"
        );
    }

    #[test]
    fn the_pointer_brushes_and_can_be_cleared() {
        let mut meadow = Meadow::grow("cape", 400.0, 300.0, 1).unwrap();
        assert_eq!(meadow.step(1.0 / 60.0), 0);
        meadow.set_pointer(200.0, 250.0, 0.0, 0.0, false, "no-such-tool");
        assert!(meadow.step(1.0 / 60.0) > 0);
        meadow.clear_pointer();
        assert_eq!(meadow.step(1.0 / 60.0), 0);
    }

    #[test]
    fn the_resident_is_reported_and_reacts() {
        let mut meadow = Meadow::grow("highveld", 800.0, 300.0, 1).unwrap();
        let at = meadow.resident();
        assert_eq!((at.len(), at[4]), (5, 0.0));
        meadow.set_pointer(at[0] + 20.0, at[1] - 10.0, 3000.0, 0.0, false, "hand");
        meadow.step(1.0 / 60.0);
        assert_eq!(meadow.resident()[4], 6.0, "a startled meerkat hides");
    }

    #[test]
    fn unknown_names_are_rejected() {
        assert!(Meadow::grow("atlantis", 400.0, 300.0, 1).is_none());
        let mut meadow = Meadow::grow("alps", 400.0, 300.0, 1).unwrap();
        assert!(meadow.set_weather("storm"));
        assert!(!meadow.set_weather("sharknado"));
        assert_eq!(regions().len(), 12);
    }
}
