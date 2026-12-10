# Touch Grass

Go outside without leaving your editor. A small meadow you can brush, cut and water, with weather from
where you are and an animal that gets used to you, for VS Code, IntelliJ, Herdr and the terminal.

**Status:** early. The simulation core, a one-frame terminal preview and the WebAssembly wrapper exist.
Nothing is installable yet.

## Layout

| Path | What it is |
| --- | --- |
| `crates/grass-core` | The simulation: blades, wind, tools, regions and saved progress. No I/O, no clock, no rendering. |
| `crates/grass-tui` | `touchgrass`, the terminal app. Today it prints one frame. |
| `crates/grass-wasm` | The core compiled to WebAssembly for the VS Code and IntelliJ views. |
| `docs/prototype` | The plan page and the browser sketch the design was tuned in. Open `index.html`. |

Each host (the VS Code extension, the IntelliJ plugin, the Herdr mod, the Claude Code plugin) will be a
thin shell under `shells/` around one of the two renderers.

## Build and test

```bash
cargo test --workspace
cargo run -p grass-tui -- preview mara storm
cargo build -p grass-wasm --target wasm32-unknown-unknown --release
```

`rust-toolchain.toml` pins the toolchain, components and the WebAssembly target.

On a managed Windows machine, a security policy may stop freshly compiled programs from running
("Access is denied" on a build script). The CI run on a push is then the build of record.

## Decisions

| Question | Decision |
| --- | --- |
| Art style | Flat vector shapes with soft gradients, generated in code (the prototype's look). |
| Location | You type a city. Looking it up from your IP address is opt-in. |
| Herdr | The meadow is the terminal app in a pane; a small mod shows stats and opens it. |
| Claude Code limit nudge | It offers to open the meadow; a setting can make it open unasked. |
| First version | Every host in the plan. |

## Roadmap

- [ ] **M0 Repository and pipelines:** private repo, workspace, CI on Linux, Windows and macOS, release pipeline.
- [ ] **M1 Grass in the terminal:** live `touchgrass` with brushing, cutting, regrowth, wind, weather and one animal.
- [ ] **M2 Grass in VS Code:** GPU renderer on the WebAssembly core, and the extension.
- [ ] **M3 The world:** twelve regions, animal behaviour, live weather and location.
- [ ] **M4 The game:** shared state file, tools, calm meter, quests, XP, friendship, field guide, badges.
- [ ] **M5 IntelliJ, the Herdr panel and the Claude Code plugin.**
- [ ] **M6 Polish:** sound, install script, weekly recap, first tagged release.
