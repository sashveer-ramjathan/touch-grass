<div align="center">

<img src="docs/images/banner.svg" alt="Touch Grass: go outside without leaving your editor" width="100%">

**A small meadow you can brush, cut and water**, with real weather from a city you choose and an
animal that gets used to you.<br>
For VS Code, JetBrains IDEs, Herdr, Claude Code and the terminal. One Rust core underneath all of them.

[![ci](https://github.com/sashveer-ramjathan/touch-grass/actions/workflows/ci.yml/badge.svg)](https://github.com/sashveer-ramjathan/touch-grass/actions/workflows/ci.yml)
![Rust 2024](https://img.shields.io/badge/Rust-2024%20edition-b7410e)
![WebAssembly](https://img.shields.io/badge/WebAssembly-core-654ff0)
![VS Code extension](https://img.shields.io/badge/VS%20Code-extension-007acc)
![JetBrains plugin](https://img.shields.io/badge/JetBrains-plugin-fe315d)
![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757)
![Windows, macOS, Linux](https://img.shields.io/badge/Windows%20·%20macOS%20·%20Linux-4f9644)

[Install](#install) · [The world](#the-world) · [The game](#the-game) · [How it works](#how-it-works) · [Project tree](#project-tree) · [Develop](#develop) · [Roadmap](#roadmap)

<img src="docs/images/demo.png" alt="The meadow on the Cape Peninsula: grass leaning in a breeze and a dassie that has come over to the hand" width="88%">

</div>

> [!NOTE]
> **Status: early.** The terminal meadow, the VS Code extension, the Claude Code plugin and the
> Herdr panel work. The JetBrains plugin builds and passes its tests but has not yet been tried in a
> running IDE. There is no tagged release yet, so installing means building from source for now.

## What you get

| | |
|---|---|
| 🌾 **Grass that answers your hand** | Thousands of blades on springs. Brush them, press them flat, cut them, water them, and watch them grow back |
| 🌍 **Twelve real places** | From the Highveld to Hokkaido, each with its own grass, light and resident animal |
| 🌦️ **The real sky** | Type a city and the meadow copies its weather, wind direction and time of day |
| 🦔 **An animal that learns you** | Keep still and it comes over. Stroke it and it trusts you. Rush it and it bolts, curls up or pounces, as its species does |
| 🏅 **A reason to come back** | Levels, a daily streak, quests, a stamp to earn in every region, thirteen badges and a weekly recap card |
| 🧘 **A break that pays** | A calm meter, deep breaths, and bonus XP for stepping outside while Claude is at its usage limit |
| 🔌 **Everywhere you work** | One progress file shared by the editor, the IDE, the terminal and Herdr, so your level and streak follow you |
| 🪶 **Light and private** | No account, no telemetry. No network at all unless you ask for live weather |

## Install

The quickest way is to let your coding agent do it. Open this repository in Claude Code, Codex,
Cursor, Copilot, Gemini CLI or another agent and say, naming the platform you want:

> *"Read INSTALL.md and install Touch Grass for VS Code."*

[INSTALL.md](INSTALL.md) is written for agents and people alike: every platform, from a release or
from source, with a check for each. By hand, the short version is:

<table>
<tr><th>Terminal</th><th>VS Code, Cursor, Windsurf</th></tr>
<tr valign="top"><td>

```bash
# macOS and Linux, into ~/.local/bin
sh scripts/install.sh

# Windows
powershell -ExecutionPolicy Bypass -File scripts/install.ps1
```

Downloads the release with `gh`, checks it against the
checksums, installs it and runs it once.

</td><td>

```bash
scripts/build-web.sh
cd shells/vscode
npm ci && npm run package
code --install-extension touch-grass.vsix
```

Then **Touch Grass: Open the Meadow** in the command
palette, or the grass icon in the activity bar.

</td></tr>
<tr><th>JetBrains IDEs</th><th>Claude Code</th></tr>
<tr valign="top"><td>

```bash
scripts/build-web.sh
cd shells/intellij && ./gradlew buildPlugin
```

**Settings | Plugins | Install Plugin from Disk...**, pick
the zip in `build/distributions`, restart.

</td><td>

```
/plugin marketplace add sashveer-ramjathan/touch-grass
/plugin install touch-grass@touch-grass
```

Then `/touch-grass:open`. The status line set-up is in
[shells/claude-code](shells/claude-code/README.md).

</td></tr>
<tr><th>Herdr</th><th>Just looking</th></tr>
<tr valign="top"><td>

```bash
sh shells/herdr/install.sh
```

Needs the terminal program on your PATH. Adds two command
palette entries; see [shells/herdr](shells/herdr/README.md).

</td><td>

```bash
touchgrass preview mara breeze --braille
```

Prints one frame as text and exits. Or open
`docs/prototype/index.html` for the original browser sketch.

</td></tr>
</table>

The repository is private, so downloads need the [GitHub CLI](https://cli.github.com) signed in as
someone with access. The programs are not code-signed yet: a managed Windows machine or macOS
Gatekeeper may refuse to run the terminal program, and the install scripts say so when that happens.

## The world

<img src="docs/images/regions.png" alt="Six meadows: Iceland in the snow at night, the Maasai Mara at dusk, the Highveld in a storm, Hokkaido in the rain, the Swiss Alps at dawn and Rottnest Island by day" width="100%">

Twelve regions, each with its own grass (height, density, stiffness, seed heads), an animal that
lives there, and a stamp you earn by doing the thing that place is known for.

| Region | Who lives there | Its stamp | How you earn it |
|---|---|---|---|
| Highveld, South Africa | meerkat | Storm caller | Brush 1,000 blades in a storm |
| Cape Peninsula, South Africa | dassie | Tablecloth layer | Brush 1,000 blades in a breeze |
| Maasai Mara, Kenya | serval | Tall friend | Water 150 blades |
| Cotswolds, England | hedgehog | Clock blower | Take a deep breath |
| Scottish Highlands | red squirrel | Monster spotter | Brush 1,000 blades at night |
| South Iceland | arctic fox | Geyser waker | Brush 1,000 blades in the snow |
| Swiss Alps | marmot | Bell ringer | Brush 1,000 blades at dawn |
| Hokkaido, Japan | fox | Blossom shaker | Brush 1,000 blades in the rain |
| Orkhon Valley, Mongolia | pika | Guest of the ger | Make friends with the pika |
| Great Plains, USA | prairie dog | Mill spinner | Cut 300 blades |
| Patagonia, Argentina | armadillo | Condor spotter | Take 2 deep breaths |
| Rottnest Island, Australia | quokka | Lamp lighter | Brush 1,000 blades at dusk |

Five kinds of weather (clear, breeze, rain, storm, snow) and four times of day (dawn, day, dusk,
night). Pick them by hand, or give a city and let the real sky decide: the meadow asks
[Open-Meteo](https://open-meteo.com) for the weather, wind direction and daylight there and refreshes
every quarter of an hour.

## The game

<img src="docs/images/guide.png" alt="The field guide: this week's recap card, today's quests, the region's quests and the regions visited" width="88%">

- **Three tools.** The hand brushes and presses, the shears cut, and the watering can (from level 2)
  waters.
- **The resident.** Keep your hand still and it may come over. Stroke it gently and trust builds, and
  that trust is remembered per region. Move too fast and a meerkat goes down its burrow, a hedgehog
  curls up, a serval pounces. The quokka is simply friendly.
- **Calm.** Slow, steady movement fills the calm meter and thrashing drains it. A full meter is a
  deep breath, which pays more than anything else and which some stamps ask for.
- **Quests.** Three new ones a day and five for each region. Finish all five in a region and its
  stamp turns gold.
- **The field guide** (`G`) shows quests, stamps, regions and badges, and **this week's recap**: a
  card you can copy or save as a picture.
- **Sound** is synthesized (wind, rain, the brush of grass, a purr) and stays off until you turn it on (`M`).

<div align="center">
<img src="docs/images/recap-card.png" alt="The weekly recap card: outside 5 days of the last 7, with a bar for each day and the week's totals" width="62%">
</div>

### In the terminal

The same meadow drawn in braille, driven by the mouse, at 30 frames a second by default.

```text
                                                            ●
    ⡀         ⢀     ⢀       ⢀                   ⢀     ⢀   ⡀   ⡀ ⢆  ⡄
 ⢠⢀⡰⠁⢠⡀⢰  ⢰⢀⠆ ⡌⡆⣠⠄⡠⢠⠈⣆ ⢀⠄⡀⢀⢀⣼⢀⢀⡀⢀  ⢀⠠⡀⣀⡆⡠  ⢀⡄⡀⢀⢀⣾ ⡀⣠⡄ ⢸ ⣦⠸⣳⡠⢀⣢⣷ ⣸⢀⡆⣱⣣⢸⡀⠠⣀⣴⢤⡀⣴⣆
⢀⣼⣼⢁⣤⣾⡧⣞⣶⣾⣿⣞⣍⣼⣡⣯⣧⣴⣽⣾⢧⢷⣼⣥⣿⣴⣯⢾⣸⣮⣾⣿⢥⣠⣶⣿⣦⡗⡝⣼⠰⣴⣳⣁⣱⣿⣮⣏⣿⣇⣼⣿⣷⢾⣿⣼⣿⡶⣿⣷⣽⡿⣗⣶⢿⣿⣿⣿⣿⢿⡇⣀⣗⣧⣽⣟⣿⡿
⢸⣯⣷⣏⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⣿⣷⣿⡿⣽⣟⣿⣿⡟⢾⢿⣿⡟⣟⢿⣷⢿⢽⣾⣧⢿⣟⡿⣼⣻⡾⣜⣿⡷⣹⡏⣿⣿⣺⣿⡿⣾⣿⣿⢺⣿⣿⣿⣿⣿⣿⣿⢿⣿⣿⣽⣧⣿⣿⣿⢸⣿⣿⢿⣿⣿⣿⣿⡿
⠸⣿⠗⢪⣟⢷⢋⣿⣿⣷⣿⣿⢿⣇⢟⡿⡫⣳⣿⢝⡿⢼⡵⢿⡿⢽⡷⡿⡿⡇⣜⣿⠟⡇⣸⢴⡗⣟⡣⡿⢊⡿⢍⢟⣗⣻⣹⣹⣿⡏⣿⡿⣏⡟⣿⡏⡿⣿⣿⠻⡟⣿⣿⢻⣿⣿⡏⡟⢿⣿⣿⡿⢸⡟⣿⢟⢾⣽
⢨⡏ ⡿⢉⢧⣾⣿⣹⠎⢰⣿⣿⣿⣾⢇⠟⡾⡣⠏⡡⣿⠕⡹⣒⡺⣯⡷⢟⠯⢯⣿⠶⢹⠕⠉⣠⡧⣺⣏⡥⢶⠞⠉⡾▗▖⢻⣿⡷⡽⡇⣿⢡⣿⢹⡇⣿⣿ ⣿⡇⣿⠈⡏⣿⠹⡇⣾⡇⣿⠃⡿⠁⣿⠃⢸⡏
⡺⡇⡼⠃⣸⢟⢏⢯⡇ ⣿⠇⣿⢱⡽ ⣾⠕⣑⢾⠞⡹⠟⠪⣴⢞⣝⣊⣡⣴⣕⡲⣵⣳⣶⣿⣟⡫⣭⣴⣦⣼⡰⠝⠒••  ⣡⣷⡏⣿⡜⡇⢸⢱⠇⣿ ⢻ ⣿⢸⢀⣿ ⢱⣿⠇⣿⢸⠃⢀⣿ ⢸⣧
⠃⡿ ⢀⡏ ⠸⡎⠃⢠⡟ ⢹⡎⢁⠎⠁⣜⠕⠁⠭⣔⡶⠿⢿⣿⢶⣻⢾⢛⣺⣟⢿⡿⠷⣮⣿⣋⣛⣝⣛⣻⣏⡹⡭⣊⢵⡟⢹⢸ ⠁⣿⠁⡇⢸⢸ ⠸ ⣼ ⢹⠈⡸⡇ ⣼⠁ ⢸⡜ ⢸⡇ ⡎⡏
⠰⠁ ⠞  ⠰⠁ ⠐⠁ ⠠⠃  ⠔⠁⡠⠔⠉⠤⠒⠞⠓⠒⠚⠛⠉⠽⢞⠲⡪⠛⠻⠭⠛⠲⢟⠛⠳⣿⣍⣿⡏ ⠚  ⠝  ⠸ ⠇ ⠇   ⠇  ⠠⠃  ⠃  ⠰⠁ ⠸ ⠠⠃
Maasai Mara, Kenya  ·  1.5°S 35.1°E  ·  breeze  ·  a serval lives here
```

```bash
touchgrass                      # open the meadow where you were last
touchgrass mara storm           # pick a region and weather
touchgrass --city Reykjavik     # the real weather, wind and light there
touchgrass --locate             # the same, for the city your public IP address suggests
touchgrass --fps 60             # frame rate, 5 to 240
touchgrass --ascii              # for fonts without braille
touchgrass stats                # your progress and where it is saved
touchgrass recap                # your last seven days
touchgrass weather Wellington   # look the sky up once and print it
```

| Key | Does | Key | Does |
|---|---|---|---|
| `1` `2` `3` | hand, shears, watering can | `g` | field guide |
| `r` / `R` | next / previous region | `l` | back to the live weather |
| `w` `t` `d` | weather, time of day, wind direction | `m` | sound (editor and browser views) |
| arrows, `Space` | move and press without a mouse | `q` | leave (progress is saved) |

## How it works

### One core, two renderers, five hosts

The rules of the game live in one place. `grass-core` is pure Rust with no I/O, no clock and no
drawing: you hand it a time step and where the hand is, and it tells you where every blade is and
what just happened. Everything else is a way of showing that.

```mermaid
flowchart TB
    subgraph core["grass-core · pure Rust, no I/O"]
        direction LR
        F["Field<br/>blades on springs,<br/>wind, weather"]
        R["Resident<br/>the animal and<br/>its trust"]
        P["Progress<br/>XP, streak, quests,<br/>stamps, recap"]
        F ~~~ R ~~~ P
    end

    core --> TUI["grass-tui<br/><b>touchgrass</b><br/>braille renderer"]
    core --> WASM["grass-wasm<br/>WebAssembly + bindings"]
    WASM --> WEB["web/<br/>WebGL renderer,<br/>2D canvas fallback"]

    TUI --> T(["Terminal"])
    TUI --> H(["Herdr pane"])
    WEB --> V(["VS Code<br/>webview"])
    WEB --> J(["JetBrains<br/>tool window"])
    WEB --> B(["Browser"])

    CC(["Claude Code plugin"]) -. "opens" .-> V
    CC -. "or opens" .-> T
    HM(["Herdr stats mod"]) -. "reads" .-> S

    T & H & V & J --> S[("state.json<br/>one shared progress file")]
```

A host is a thin shell: it puts one of the two renderers on screen, saves the progress file and
adds what its platform is good at (a status bar item, a tool window, a command palette entry). No
shell reimplements a rule; where one needs a number, a test checks it against the core's source.

### One frame

```mermaid
flowchart LR
    I["Pointer or keys"] --> A["app.js<br/>frame loop"]
    A -- "set_pointer, step(dt)" --> G["Game<br/>(WebAssembly)"]
    G -- "every blade,<br/>as one flat array" --> D{"GPU<br/>available?"}
    D -- "yes" --> GL["gl.js<br/>WebGL2, instanced blades"]
    D -- "no" --> SW["soft.js<br/>2D canvas"]
    GL & SW --> SC(["Screen"])
    G -- "news: quest done,<br/>badge, stamp" --> U["ui.js toast<br/>sound.js chime"]
    G -- "progress JSON,<br/>when it changes" --> HO["host.js"] --> SV[("save")]
```

Each blade is a small spring: the hand and the wind push it, stiffness pulls it back, cutting
shortens it and it grows again. The simulation runs in WebAssembly and hands the renderer one flat
array a frame, far blades first, which the GPU draws as instances of a single blade shape. If the
machine cannot keep up, the meadow thins its grass instead of dropping frames. The terminal app runs
the same `step` and draws the result as braille cells with `crossterm`.

### One progress file, many hosts

Every host reads and writes the same `state.json`, and two can be open at once. Nothing is locked.
Instead, progress only ever grows, so two copies can always be folded together: take the larger of
each count and the union of each set. A host looks at the file before it saves, and if another host
got there first it folds that in and writes the result.

```mermaid
sequenceDiagram
    participant V as VS Code meadow
    participant F as state.json
    participant T as Terminal meadow
    V->>F: save (brushed 1,200 · stamp: Bell ringer)
    Note over T: brushed 900 · badge: First friend
    T->>F: before saving: has someone else saved?
    F-->>T: yes, VS Code did
    T->>T: Progress::merge → brushed 1,200 · the stamp and the badge
    T->>F: save the merged progress
    V->>F: next save: look first
    F-->>V: the terminal saved
    V->>V: merge → the same result
```

| System | Where it lives |
|---|---|
| Windows | `%APPDATA%\touch-grass\state.json` |
| macOS | `~/Library/Application Support/touch-grass/state.json` |
| Linux | `~/.local/state/touch-grass/state.json` |

`TOUCHGRASS_STATE` moves it. The file keeps your totals, the last fourteen days for the recap, and
per-region trust and quests. It never leaves your machine.

### When Claude hits its limit

```mermaid
flowchart LR
    L["A usage limit<br/>stops Claude"] --> HK["Plugin hook<br/>notes the limit"]
    HK --> ST["Status line:<br/>time to touch grass,<br/>and when the limit resets"]
    ST --> O{{"You run<br/>/touch-grass:open"}}
    HK -. "if you turned<br/>auto-open on" .-> M
    O --> M["The meadow opens<br/>VS Code, else the terminal"]
    M --> X["A minute outside<br/>= bonus XP and the<br/>Well-timed break badge"]
    X --> N["Claude's next finished<br/>turn clears the note"]
```

Claude Code lets a plugin's hooks act at a limit but not print, so the nudge shows in the status
line. One limit pays once.

### What touches the network

| When | Goes to | What is sent |
|---|---|---|
| You set a city | [Open-Meteo](https://open-meteo.com) (no account or key) | The city name, then its coordinates |
| You choose "Find me" or `--locate` | [GeoJS](https://www.geojs.io) | One request; it sees your IP address as any site does |
| Otherwise | Nowhere | Nothing |

### From commit to release

```mermaid
flowchart LR
    C["Push or<br/>pull request"] --> CI
    subgraph CI["ci"]
        direction LR
        L1["fmt + clippy"]
        T1["tests on Linux,<br/>Windows, macOS"]
        W1["web bundle, and the<br/>extension inside a<br/>real VS Code"]
        P1["plugin, Herdr mod,<br/>install scripts"]
        J1["JetBrains plugin"]
    end
    CI --> TAG{{"Tag v0.1.0"}}
    TAG --> VC["Versions agree<br/>in four files?"]
    VC --> BLD["Build for 4 targets,<br/>.vsix and plugin zip"]
    BLD --> TRY["Install what was packed,<br/>the way a user would"]
    TRY --> REL(["GitHub release<br/>+ SHA256SUMS"])
```

## Project tree

```
touch-grass/
├── crates/
│   ├── grass-core/             the simulation; game rules live here and nowhere else
│   │   └── src/
│   │       ├── field.rs        blades, wind, weather, tools
│   │       ├── blade.rs        one blade: a spring that bends, is cut and regrows
│   │       ├── resident.rs     the animal: approach, trust, how it startles
│   │       ├── region.rs       the twelve regions and their stamps
│   │       ├── sky.rs          real weather readings turned into the meadow's sky
│   │       ├── look.rs         colours for each region, weather and time of day
│   │       ├── calm.rs         the calm meter and deep breaths
│   │       ├── quest.rs        daily and per-region quests
│   │       ├── progress.rs     XP, levels, streak, badges, merging two saves
│   │       ├── recap.rs        the per-day log and the weekly recap
│   │       └── rng.rs          a small seeded random number generator
│   ├── grass-tui/              `touchgrass`, the terminal program
│   │   └── src/                live view, braille and ASCII canvases, guide, recap, weather, save file
│   └── grass-wasm/             the core's WebAssembly bindings (`Game`)
├── web/                        the meadow as a page: plain ES modules, no bundler
│   ├── app.js                  the frame loop
│   ├── gl.js · soft.js         the WebGL renderer and the 2D canvas fallback
│   ├── sky.js · critter.js     the sky and the animal, drawn as vectors
│   ├── ui.js · guide.js        the toolbar and the field guide
│   ├── recap.js · sound.js     the recap card and the synthesized sound
│   ├── weather.js              live weather for a city
│   ├── host.js                 the bridge to whichever host is showing the page
│   └── pkg/                    the built WebAssembly (generated by scripts/build-web.sh)
├── shells/
│   ├── vscode/                 the extension: editor tab, side bar, bottom panel, status bar
│   ├── intellij/               the JetBrains plugin: tool window, status bar widget, settings
│   ├── herdr/                  the Herdr mod: stats panel and command palette entries
│   └── claude-code/            the Claude Code plugin: /touch-grass:open, limit hooks, status line
├── scripts/
│   ├── install.sh · install.ps1    install a release, with checksum checks
│   ├── build-web.sh                compile the core to WebAssembly into web/pkg
│   ├── in-docker.sh                run any build in a Linux container
│   └── tests/                      the install scripts, tested against made-up releases
├── docs/
│   ├── images/                 the pictures in this README
│   └── prototype/              the plan page and the browser sketch the design was tuned in
├── .github/workflows/          ci.yml and release.yml
├── .claude-plugin/             the marketplace file that makes the repository installable
├── INSTALL.md                  install instructions an agent or a person can follow
└── AGENTS.md                   how to work on the code (CLAUDE.md and GEMINI.md point here)
```

Each shell has its own README: [vscode](shells/vscode/README.md) ·
[intellij](shells/intellij/README.md) · [herdr](shells/herdr/README.md) ·
[claude-code](shells/claude-code/README.md).

## Develop

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
scripts/build-web.sh                              # WebAssembly core and bindings into web/pkg
(cd shells/vscode && npm ci && npm run check:web && npm test)
(cd shells/vscode && npm run test:integration)    # opens the meadow inside a real VS Code
(cd shells/intellij && ./gradlew test buildPlugin verifyPluginStructure)
sh shells/claude-code/tests/run.sh                # the Claude Code plugin's scripts
node shells/herdr/tests/check.mjs                 # the Herdr mod, against the core's rules
sh scripts/tests/install.sh                       # the install script (scripts/tests/install.ps1 on Windows)
```

`rust-toolchain.toml` pins the toolchain, its components and the WebAssembly target.
[AGENTS.md](AGENTS.md) lists what is easy to get wrong.

> [!TIP]
> On a managed Windows machine a security policy may stop freshly compiled programs from running
> ("Access is denied" on a build script). `scripts/in-docker.sh` runs any command in a Linux Rust
> container instead: `scripts/in-docker.sh cargo test --workspace`, or
> `scripts/in-docker.sh cargo run --release -p grass-tui` to play there.
> `shells/intellij/in-docker.sh` does the same for Gradle.

### Releasing

Set the version in `Cargo.toml` (`[workspace.package]`), `shells/vscode/package.json`,
`shells/claude-code/.claude-plugin/plugin.json` and
`shells/intellij/src/main/resources/META-INF/plugin.xml`, then push a tag that matches it:

```bash
git tag v0.1.0 && git push origin v0.1.0
```

The `release` workflow builds `touchgrass` for Linux, Windows and both kinds of Mac, packages the VS
Code extension and the JetBrains plugin, and publishes them with checksums as a GitHub release.
Running the workflow by hand (Actions, release, Run workflow) builds the same files and attaches
them to the run without publishing.

## Decisions

| Question | Decision |
|---|---|
| Art style | Flat vector shapes with soft gradients, generated in code. No image files in the game. |
| Location | You type a city. Looking it up from your IP address is opt-in. |
| Herdr | The meadow is the terminal app in a pane; a small mod shows stats and opens it. |
| Claude Code limit nudge | It offers to open the meadow; a setting can make it open unasked. |
| First version | Every host in the plan. |

## Roadmap

- [x] **M0 Repository and pipelines:** private repo, workspace, CI on Linux, Windows and macOS, release pipeline.
- [ ] **M1 Grass in the terminal:** live `touchgrass` with brushing, cutting, regrowth, wind, weather and one animal (done); checking mouse-motion reporting inside Herdr, VS Code and JetBrains terminals (to do).
- [x] **M2 Grass in VS Code:** GPU renderer on the WebAssembly core, software fallback, the extension with settings, shared progress, a status bar item and an integration test that opens it inside a real VS Code.
- [x] **M3 The world:** twelve regions and their animals' behaviour, live weather for a city, and the opt-in lookup of your city from your IP address.
- [x] **M4 The game:** shared state file, tools, XP, friendship, the calm meter and deep breaths, badges, a stamp for each region, five quests a region and three a day, the field guide, and bonus XP for a break taken while Claude is at its limit.
- [ ] **M5 JetBrains, the Herdr panel and the Claude Code plugin:** the Claude Code plugin (done); the Herdr mod (done); the JetBrains plugin (built and unit-tested; trying it in a running IDE is to do).
- [ ] **M6 Polish:** the weekly recap (done); sound (done); install scripts and install instructions an agent can follow (done); first tagged release (to do).
