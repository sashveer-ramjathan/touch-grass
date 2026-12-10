//! How each region looks: its grass, its soil and its resident's coat and shape.
//!
//! Colours live in the core so that the terminal, the editor views and anything else draw the same
//! place the same way.

use crate::region::RegionId;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rgb(pub u8, pub u8, pub u8);

impl Rgb {
    /// A colour from `0xRRGGBB`.
    pub const fn hex(value: u32) -> Rgb {
        Rgb((value >> 16) as u8, (value >> 8) as u8, value as u8)
    }

    /// The colour as `#rrggbb`.
    pub fn css(self) -> String {
        format!("#{:02x}{:02x}{:02x}", self.0, self.1, self.2)
    }
}

/// How the resident carries itself when it is standing still.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Body {
    /// On four legs.
    Quad,
    /// Sitting up on its haunches, like a meerkat on watch.
    Upright,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Look {
    /// Grass colours: sunlit tips, the body of the blade, and the shaded base.
    pub grass: [Rgb; 3],
    pub soil: Rgb,
    /// Seed heads.
    pub seed: Rgb,
    /// The resident's coat.
    pub fur: Rgb,
    pub body: Body,
    /// A bushy tail.
    pub tail: bool,
    /// Spines along its back.
    pub spiky: bool,
    /// Pointed ears instead of round ones.
    pub pointy: bool,
    /// Banded armour.
    pub armor: bool,
    pub spots: bool,
    /// Looks as if it is smiling.
    pub smile: bool,
}

const TAIL: u8 = 1;
const SPIKY: u8 = 2;
const POINTY: u8 = 4;
const ARMOR: u8 = 8;
const SPOTS: u8 = 16;
const SMILE: u8 = 32;

const fn look(grass: [u32; 3], soil: u32, seed: u32, fur: u32, body: Body, traits: u8) -> Look {
    Look {
        grass: [Rgb::hex(grass[0]), Rgb::hex(grass[1]), Rgb::hex(grass[2])],
        soil: Rgb::hex(soil),
        seed: Rgb::hex(seed),
        fur: Rgb::hex(fur),
        body,
        tail: traits & TAIL != 0,
        spiky: traits & SPIKY != 0,
        pointy: traits & POINTY != 0,
        armor: traits & ARMOR != 0,
        spots: traits & SPOTS != 0,
        smile: traits & SMILE != 0,
    }
}

use Body::{Quad, Upright};

/// One entry per region, in the order of [`RegionId`].
#[rustfmt::skip]
const LOOKS: [Look; 12] = [
    /* highveld  */ look([0xdcc766, 0xa9a047, 0x6d7f34], 0x8a5530, 0xa4502c, 0xc9a274, Upright, 0),
    /* cape      */ look([0xa8b86a, 0x7d9454, 0x566f44], 0xb9a888, 0x8a6a44, 0x8a7660, Quad, 0),
    /* mara      */ look([0xd9c264, 0xa89a44, 0x6f7a30], 0x8a5a34, 0xb5673a, 0xdcae58, Quad, POINTY | SPOTS),
    /* cotswolds */ look([0x7cc455, 0x4c9a3f, 0x2c6e33], 0x4a3a28, 0xb9b36a, 0x8a6a4a, Quad, SPIKY),
    /* scotland  */ look([0x9cb85a, 0x6f8f4a, 0x4a6a3c], 0x3a3028, 0xb9a56a, 0xc0582a, Quad, TAIL | POINTY),
    /* iceland   */ look([0xa9c65a, 0x7fa34c, 0x4f7a48], 0x2e2c2e, 0xc9c078, 0xe6e4e0, Quad, TAIL | POINTY),
    /* alps      */ look([0x84c862, 0x4a9c52, 0x28704a], 0x4b4436, 0xc9c078, 0x9c7b55, Quad, 0),
    /* hokkaido  */ look([0x93cf5c, 0x58a84e, 0x2f7c4c], 0x3d3326, 0xc9c078, 0xd9722e, Quad, TAIL | POINTY),
    /* mongolia  */ look([0xb9c86a, 0x8aa052, 0x5f7a44], 0x6a5a40, 0xd9cf9a, 0xb89a72, Quad, 0),
    /* plains    */ look([0xe2cf74, 0xb3a652, 0x7d8a3c], 0x6b5a36, 0xd9b560, 0xc8a56e, Upright, 0),
    /* patagonia */ look([0xd6c878, 0xa8a05a, 0x767a44], 0x6a5a44, 0xe3d49a, 0xb59a7a, Quad, ARMOR),
    /* rottnest  */ look([0xb8c47a, 0x8aa060, 0x5d7a4c], 0xdcc99a, 0xcdbb7a, 0xa07c58, Quad, SMILE),
];

impl RegionId {
    /// How this region is drawn.
    pub fn look(self) -> &'static Look {
        // LOOKS is declared in the same order as the enum.
        &LOOKS[self as usize]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hex_colours_round_trip() {
        assert_eq!(Rgb::hex(0x0a_ff_10), Rgb(10, 255, 16));
        assert_eq!(Rgb::hex(0x0a_ff_10).css(), "#0aff10");
    }

    #[test]
    fn looks_line_up_with_their_regions() {
        assert_eq!(RegionId::Cotswolds.look().fur.css(), "#8a6a4a");
        assert!(RegionId::Cotswolds.look().spiky, "the hedgehog has spines");
        assert_eq!(RegionId::Highveld.look().body, Body::Upright);
        assert!(RegionId::Patagonia.look().armor, "the armadillo has armour");
        assert!(RegionId::Rottnest.look().smile, "the quokka smiles");
        assert!(RegionId::Iceland.look().fur.0 > 200, "the arctic fox is white");
    }

    #[test]
    fn grass_runs_from_light_tips_to_a_dark_base() {
        let brightness = |colour: Rgb| u32::from(colour.0) + u32::from(colour.1) + u32::from(colour.2);
        for region in RegionId::ALL {
            let [tip, body, base] = region.look().grass;
            assert!(
                brightness(tip) > brightness(body) && brightness(body) > brightness(base),
                "{region:?}"
            );
        }
    }
}
