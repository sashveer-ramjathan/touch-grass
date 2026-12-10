# Touch Grass

Go outside without leaving your editor. A small meadow you can brush, cut and water, with weather from
where you are and an animal that gets used to you, for VS Code, IntelliJ, Herdr and the terminal.

**Status:** early. The terminal meadow is playable from source; the editor extensions are not built yet.

## Layout

| Path | What it is |
| --- | --- |
| `crates/grass-core` | The simulation: blades, wind, tools, regions, the resident animal and saved progress. No I/O, no clock, no rendering. |
| `crates/grass-tui` | `touchgrass`, the terminal app: a live, mouse-driven meadow drawn in braille. |
| `crates/grass-wasm` | The core compiled to WebAssembly for the VS Code and IntelliJ views. |
| `docs/prototype` | The plan page and the browser sketch the design was tuned in. Open `index.html`. |

Each host (the VS Code extension, the IntelliJ plugin, the Herdr mod, the Claude Code plugin) will be a
thin shell under `shells/` around one of the two renderers.

## The terminal meadow

```bash
cargo run --release -p grass-tui                  # open the meadow where you were last
cargo run --release -p grass-tui -- mara storm    # pick a region and weather
cargo run --release -p grass-tui -- --fps 60      # frame rate, 5 to 240 (default 30)
cargo run --release -p grass-tui -- --ascii       # for fonts without braille
```

Move the mouse to brush the grass. Hold the button to press it flat, or to cut or water it with the
other tools. Keep your hand still and the animal that lives there may come over; stroke it and it
learns to trust you; move too fast and it reacts the way its species does.

| Key | What it does |
| --- | --- |
| `1` `2` `3` | Hand, shears, watering can (the can unlocks at level 2) |
| `r` / `R` | Next / previous region |
| `w` `t` `d` | Change the weather, the time of day, the wind direction |
| arrows, space | Move and press the hand without a mouse |
| `q` | Leave (progress is saved) |

`touchgrass stats` shows your progress and where it is saved; `TOUCHGRASS_STATE` moves the file.
`touchgrass preview [region] [weather] [--braille]` prints one frame as plain text.

## Build and test

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo build -p grass-wasm --target wasm32-unknown-unknown --release
```

`rust-toolchain.toml` pins the toolchain, components and the WebAssembly target.

On a managed Windows machine, a security policy may stop freshly compiled programs from running
("Access is denied" on a build script). `scripts/in-docker.sh` runs any command in a Linux Rust
container instead, for example `scripts/in-docker.sh cargo test --workspace`, or
`scripts/in-docker.sh cargo run --release -p grass-tui` to play there.

## Decisions

| Question | Decision |
| --- | --- |
| Art style | Flat vector shapes with soft gradients, generated in code (the prototype's look). |
| Location | You type a city. Looking it up from your IP address is opt-in. |
| Herdr | The meadow is the terminal app in a pane; a small mod shows stats and opens it. |
| Claude Code limit nudge | It offers to open the meadow; a setting can make it open unasked. |
| First version | Every host in the plan. |

## Roadmap

- [ ] **M0 Repository and pipelines:** private repo, workspace, CI on Linux, Windows and macOS (done); release pipeline (to do).
- [ ] **M1 Grass in the terminal:** live `touchgrass` with brushing, cutting, regrowth, wind, weather and one animal (done); checking mouse-motion reporting inside Herdr, VS Code and JetBrains terminals (to do).
- [ ] **M2 Grass in VS Code:** GPU renderer on the WebAssembly core, and the extension.
- [ ] **M3 The world:** twelve regions, animal behaviour, live weather and location.
- [ ] **M4 The game:** shared state file, tools, calm meter, quests, XP, friendship, field guide, badges.
- [ ] **M5 IntelliJ, the Herdr panel and the Claude Code plugin.**
- [ ] **M6 Polish:** sound, install script, weekly recap, first tagged release.
