//! Touch Grass simulation core.
//!
//! Pure logic: no I/O, no clock, no rendering. A host (the WebAssembly view or the terminal app)
//! feeds it elapsed time and pointer input, then reads the blades back and draws them.

pub mod blade;
pub mod calm;
pub mod field;
pub mod look;
pub mod progress;
pub mod quest;
pub mod recap;
pub mod region;
pub mod resident;
pub mod rng;
pub mod sky;

pub use blade::Blade;
pub use calm::Calm;
pub use field::{Field, Pointer, StepEvents, Tool, Weather, Wind};
pub use look::Look;
pub use progress::{Badge, Outcome, Progress, Trust};
pub use quest::{Daily, DailyQuest, Place, Quest, Scene};
pub use recap::{Day, Recap};
pub use region::{REGIONS, Region, RegionId, StampRule, Startle};
pub use resident::{Mood, Resident};
pub use sky::{Observation, TimeOfDay};

/// The crate version, shown by every host's "doctor" output.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
