# Touch Grass

Go outside without leaving your editor. A small meadow you can brush, cut and water, with weather from
where you are and an animal that gets used to you, for VS Code, JetBrains IDEs, Herdr, Claude Code
and the terminal.

**Status:** early. The terminal meadow, the VS Code extension, the Claude Code plugin and the Herdr
panel work. The JetBrains plugin builds and passes its tests but has not yet been tried in a
running IDE.

## Install

The quickest way is to let your coding agent do it. Open this repository in Claude Code, Codex,
Cursor, Copilot, Gemini CLI or another agent and say, naming the platform you want:

> Read INSTALL.md and install Touch Grass for VS Code.

[INSTALL.md](INSTALL.md) is written for agents and people alike: every platform (the terminal, VS
Code and its forks, JetBrains IDEs, Herdr, Claude Code), from a release or from source, with a check
for each. [AGENTS.md](AGENTS.md) tells an agent how to work on the code.

## Layout

| Path | What it is |
| --- | --- |
| `crates/grass-core` | The simulation: blades, wind, tools, regions, the resident animal and saved progress. No I/O, no clock, no rendering. |
| `crates/grass-tui` | `touchgrass`, the terminal app: a live, mouse-driven meadow drawn in braille. |
| `crates/grass-wasm` | The core compiled to WebAssembly for the VS Code and IntelliJ views. |
| `web` | The meadow as a web page: a WebGL renderer (with a 2D canvas fallback) on the WebAssembly core. Plain ES modules, no bundler. |
| `shells/vscode` | The VS Code extension: shows `web` in an editor tab and in the bottom panel. |
| `shells/claude-code` | The Claude Code plugin: `/touch-grass:open`, a nudge when a usage limit stops Claude, and a status line segment. |
| `shells/intellij` | The JetBrains plugin: shows `web` in a tool window through the IDE's embedded browser, with a status bar widget and a settings page. |
| `shells/herdr` | The Herdr mod: a panel with your level, streak, stamps and badges, and command palette entries that open the meadow in a pane. |
| `docs/prototype` | The plan page and the browser sketch the design was tuned in. Open `index.html`. |

Each host (the VS Code extension, the IntelliJ plugin, the Herdr mod, the Claude Code plugin) is a
thin shell under `shells/` around one of the two renderers. Hosts share one progress file, so the
level and streak are the same everywhere.

## The terminal meadow

Install the released program (once there is a release; the repository is private, so downloading
needs the [GitHub CLI](https://cli.github.com), signed in):

```bash
sh scripts/install.sh                                              # macOS and Linux, into ~/.local/bin
powershell -ExecutionPolicy Bypass -File scriptsinstall.ps1      # Windows, into %LOCALAPPDATA%Programs	ouch-grass
```

Both take a version (`--version 0.1.0`, `-Version 0.1.0`), another place to install to (`--to`,
`-To`), and a folder of release files you downloaded yourself (`--from`, `-From`). They check the
file against the release's checksums before unpacking it, and run it once to make sure it starts.
On Windows, `-AddToPath` also puts the folder on your PATH.

Or run it from source:

```bash
cargo run --release -p grass-tui                  # open the meadow where you were last
cargo run --release -p grass-tui -- mara storm    # pick a region and weather
cargo run --release -p grass-tui -- --fps 60      # frame rate, 5 to 240 (default 30)
cargo run --release -p grass-tui -- --ascii       # for fonts without braille
cargo run --release -p grass-tui -- --city Reykjavik   # the real weather, wind and light there
```

Move the mouse to brush the grass. Hold the button to press it flat, or to cut or water it with the
other tools. Keep your hand still and the animal that lives there may come over; stroke it and it
learns to trust you; move too fast and it reacts the way its species does.

| Key | What it does |
| --- | --- |
| `1` `2` `3` | Hand, shears, watering can (the can unlocks at level 2) |
| `r` / `R` | Next / previous region |
| `w` `t` `d` | Change the weather, the time of day, the wind direction |
| `l` | Go back to the live weather, after changing any of those by hand |
| `g` | The field guide: quests, stamps, regions and badges |
| arrows, space | Move and press the hand without a mouse |
| `q` | Leave (progress is saved) |

`touchgrass stats` shows your progress and where it is saved; `TOUCHGRASS_STATE` moves the file.
`touchgrass recap` shows your last seven days: the days you were out, what you brushed and earned.
`touchgrass preview [region] [weather] [--braille]` prints one frame as plain text.

`--city NAME` (or `TOUCHGRASS_CITY`) makes the meadow copy the real weather, wind direction and time
of day over that city, refreshed every quarter of an hour; `--locate` does the same for the city
your public IP address suggests. `touchgrass weather CITY` looks the sky up once and prints it, to
check that it can be had. The city name goes to [Open-Meteo](https://open-meteo.com) (no account or
key); `--locate` makes one request to [GeoJS](https://www.geojs.io), which sees your IP address as
any site you visit does. Without those options the terminal app makes no network requests.

## The meadow in VS Code

```bash
scripts/build-web.sh                      # the WebAssembly core into web/pkg
cd shells/vscode
npm ci
npm run package                           # touch-grass.vsix
code --install-extension touch-grass.vsix
```

The grass icon in the activity bar opens the meadow in the side bar; **Touch Grass: Open the Meadow**
in the command palette opens it as a tab; the **Touch Grass** tab in the bottom panel keeps a small
one next to the terminal. Settings (`touchGrass.*`) choose 30 or 60
frames a second or the display's rate, the GPU or software drawing, and the region. If the machine
cannot keep up, the meadow thins its grass instead of dropping frames.

Choose **Live weather** in the weather picker and start typing a city: matching places are suggested
as you type. The meadow then shows the real weather, wind direction and time of day there, refreshed
every quarter of an hour. What you type in the city box goes to [Open-Meteo](https://open-meteo.com)
(no account or key) and nothing else does; until you choose live weather the meadow makes no network
requests. **Find me**, next to the city box, fills the city in from your public IP address: it asks
[GeoJS](https://www.geojs.io) once, only when you press it. Weather data by Open-Meteo.com. Every CI run on `main`
attaches the built `touch-grass.vsix`. See [shells/vscode](shells/vscode/README.md).

To try the page in a browser, serve `web/` with any static file server and open `index.html`
(`?renderer=software&frameRate=30` tries the fallback).

## The JetBrains plugin

```bash
scripts/build-web.sh
(cd shells/intellij && ./gradlew buildPlugin)     # build/distributions/touch-grass-<version>.zip
```

Install the zip with **Settings | Plugins | Install Plugin from Disk...**. The same meadow as in VS
Code, in a **Touch Grass** tool window, with your level and streak in the status bar and settings
under **Tools | Touch Grass**. It works in any JetBrains IDE from 2025.3. See
[shells/intellij](shells/intellij/README.md), which also says plainly what has not been tested yet.

## The Claude Code plugin

```
/plugin marketplace add sashveer-ramjathan/touch-grass
/plugin install touch-grass@touch-grass
```

`/touch-grass:open` opens the meadow in VS Code if the extension is installed, otherwise the terminal
app in a new window. When a usage limit stops Claude, the status line says it is time to touch grass
and when the limit resets; an option opens the meadow by itself instead. See
[shells/claude-code](shells/claude-code/README.md) for the status line set-up.

## The Herdr mod

```bash
sh shells/herdr/install.sh
```

In Herdr the meadow is the terminal app in a pane. The mod adds two command palette entries: one
splits the focused pane and runs `touchgrass` in it, the other opens a small panel with your level,
streak, stamps, badges and today's quests, which updates when any meadow saves. It reads the shared
progress file and writes nothing. See [shells/herdr](shells/herdr/README.md).

## Build and test

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
scripts/build-web.sh                              # WebAssembly core and bindings into web/pkg
(cd shells/vscode && npm ci && npm run check:web && npm test)
(cd shells/vscode && npm run test:integration)    # opens the meadow inside a real VS Code
(cd shells/intellij && ./gradlew test buildPlugin verifyPluginStructure)   # the JetBrains plugin
sh shells/claude-code/tests/run.sh                # the Claude Code plugin's scripts
sh scripts/tests/install.sh                       # the install script (scripts	estsinstall.ps1 on Windows)
node shells/herdr/tests/check.mjs                 # the Herdr mod, against the core's rules
```

`rust-toolchain.toml` pins the toolchain, components and the WebAssembly target.

On a managed Windows machine, a security policy may stop freshly compiled programs from running
("Access is denied" on a build script). `scripts/in-docker.sh` runs any command in a Linux Rust
container instead, for example `scripts/in-docker.sh cargo test --workspace`, or
`scripts/in-docker.sh cargo run --release -p grass-tui` to play there, and
`scripts/in-docker.sh scripts/build-web.sh` for the WebAssembly core.

## Releases

Set the version in `Cargo.toml` (`[workspace.package]`), `shells/vscode/package.json`,
`shells/claude-code/.claude-plugin/plugin.json` and
`shells/intellij/src/main/resources/META-INF/plugin.xml`, then push a tag that matches it:

```bash
git tag v0.1.0 && git push origin v0.1.0
```

The `release` workflow builds `touchgrass` for Linux, Windows and both kinds of Mac, packages the VS
Code extension and the JetBrains plugin, and publishes them with checksums as a GitHub release. Running the workflow by hand
(Actions, release, Run workflow) builds the same files and attaches them to the run without
publishing. Either way each job installs what it has just packed with the install script and runs
it. The programs are not code-signed yet, so a managed Windows machine or macOS Gatekeeper may
refuse to run them; the install scripts say so when that happens.

## Decisions

| Question | Decision |
| --- | --- |
| Art style | Flat vector shapes with soft gradients, generated in code (the prototype's look). |
| Location | You type a city. Looking it up from your IP address is opt-in. |
| Herdr | The meadow is the terminal app in a pane; a small mod shows stats and opens it. |
| Claude Code limit nudge | It offers to open the meadow; a setting can make it open unasked. |
| First version | Every host in the plan. |

## Roadmap

- [x] **M0 Repository and pipelines:** private repo, workspace, CI on Linux, Windows and macOS, release pipeline.
- [ ] **M1 Grass in the terminal:** live `touchgrass` with brushing, cutting, regrowth, wind, weather and one animal (done); checking mouse-motion reporting inside Herdr, VS Code and JetBrains terminals (to do).
- [ ] **M2 Grass in VS Code:** GPU renderer on the WebAssembly core, software fallback, the extension with settings, shared progress and a status bar item and an integration test that opens it inside a real VS Code.
- [x] **M3 The world:** twelve regions and their animals' behaviour, live weather for a city in the VS Code view and the terminal app, and the opt-in lookup of your city from your IP address.
- [x] **M4 The game:** shared state file (hosts open at once fold each other's progress in), tools, XP, friendship, the calm meter and deep breaths, badges, a stamp for each region earned by what that place is known for, five quests a region and three a day, the field guide in the VS Code view and the terminal app (`G`), and bonus XP for a break taken while Claude is at its limit.
- [ ] **M5 IntelliJ, the Herdr panel and the Claude Code plugin:** the Claude Code plugin with `/touch-grass:open`, the limit nudge and the status line segment (done); the Herdr mod with a stats panel and command palette entries that open the meadow (done); the JetBrains plugin with the meadow in a tool window, a status bar widget and settings (built and unit-tested; trying it in a running IDE is to do).
- [ ] **M6 Polish:** the weekly recap, as a card to copy or save from the field guide and as `touchgrass recap` (done); sound in the VS Code and browser views, off until turned on (done); install scripts for macOS, Linux and Windows, and install instructions an agent can follow (done); first tagged release (to do).
