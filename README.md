<div align="center">

<img src="docs/images/banner.svg" alt="Touch Grass: go outside without leaving your editor" width="100%">

**You were told to touch grass. Now you can, without closing the laptop.**<br>
A small meadow you can brush, cut and water, with real weather from a city you choose and an animal
that judges how fast you move your mouse.<br>
For VS Code, JetBrains IDEs, Herdr, Claude Code and the terminal. Irresponsibly over-engineered in Rust.

[![ci](https://github.com/sashveer-ramjathan/touch-grass/actions/workflows/ci.yml/badge.svg)](https://github.com/sashveer-ramjathan/touch-grass/actions/workflows/ci.yml)
![Rust 2024](https://img.shields.io/badge/Rust-2024%20edition-b7410e)
![WebAssembly](https://img.shields.io/badge/WebAssembly-core-654ff0)
![VS Code extension](https://img.shields.io/badge/VS%20Code-extension-007acc)
![JetBrains plugin](https://img.shields.io/badge/JetBrains-plugin-fe315d)
![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757)
![Windows, macOS, Linux](https://img.shields.io/badge/Windows%20·%20macOS%20·%20Linux-4f9644)
[![MIT licence](https://img.shields.io/badge/licence-MIT-4f9644)](LICENSE)<br>
![grass: touched](https://img.shields.io/badge/grass-touched-4f9644)
![pollen: 0](https://img.shields.io/badge/pollen-0-f2c94c)
![sunscreen: not required](https://img.shields.io/badge/sunscreen-not%20required-e9a23b)
![going outside: optional](https://img.shields.io/badge/going%20outside-optional-8b6f5a)

[Why](#why-does-this-exist) · [Install](#install) · [The world](#the-world) · [The game](#the-game) · [The science](#is-there-any-science-to-this) · [How it works](#how-it-works) · [Project tree](#project-tree) · [FAQ](#faq) · [Coming soon](#coming-soon) · [Roadmap](#roadmap)

<img src="docs/images/demo.png" alt="The meadow on the Cape Peninsula: grass leaning in a breeze and a dassie that has come over to the hand" width="88%">

</div>

> **Nobody:**<br>
> **Absolutely nobody:**<br>
> **Me:** writes a spring simulation in Rust, compiles it to WebAssembly and ships it to five
> different hosts, so that I can technically say I touched grass today.

> [!NOTE]
> **Status: it works.** Every host has been opened and used by a person, not only by its tests: the
> terminal meadow, the VS Code extension, the JetBrains plugin, the Claude Code plugin and the Herdr
> panel. Releases hold a build of each for Windows, macOS and Linux: see [Install](#install). What
> is next is under [Coming soon](#coming-soon).

> [!WARNING]
> This does not count as going outside. Your doctor, your mother and
> [Merriam-Webster](https://www.merriam-webster.com/dictionary/touch%20grass) all agree on this.

## Why does this exist

<div align="center">
<img src="docs/images/meme-renderer.png" alt="The meadow, captioned: they told me to touch grass, they did not specify a renderer" width="72%">
</div>

Somewhere on the internet, right now, someone is telling someone else to *go touch grass*. It means
you have been online too long and should rejoin the physical world for a bit. It is good advice.
This project is what happens when you take it literally and still refuse to stand up.

```mermaid
timeline
    title A short history of being told to go outside
    2015 : The earliest known examples appear on Twitter
    2016 : First known use, according to Merriam-Webster
    2021 : Peak touch grass. It is the standard reply to any opinion
    2024 : Merriam-Webster adds it to the dictionary
    2026 : Somebody implements it in Rust instead of going outside
```

The dictionary's definition is *"to participate in normal activities in the real world especially as
opposed to online experiences and interactions"*. We have read it carefully and built the opposite.
(History from [Know Your Meme](https://knowyourmeme.com/memes/touch-grass),
[Merriam-Webster](https://www.merriam-webster.com/dictionary/touch%20grass) and
[NPR](https://www.npr.org/2024/10/04/g-s1-26417/new-words-phrases-added-merriam-webster).)

### Real grass versus this

<div align="center">
<img src="docs/images/meme-dassie.png" alt="A dassie declines going outside (weather, pollen, other people) and approves of a thousand blades of grass simulated in Rust in the side bar, with CI on three operating systems" width="56%">
</div>

| | Real grass | Touch Grass |
|---|---|---|
| Pollen | Yes | No |
| Bugs | Yes | Only the software kind |
| Works during a stand-up | Frowned upon | Side bar |
| Weather | Whatever you get | Whatever Reykjavik is getting |
| Needs shoes | Usually | No |
| Has CI | No | Linux, Windows and macOS |
| Unit tests | 0 | More than 200 |
| Vitamin D | Yes | No. Please also go outside |
| Wildlife | Will not come near you | Comes over if you sit still, like a real one, but faster |
| Frame rate | Limited by your eyes | Limited by your GPU |

And the four stages of enlightenment:

| | |
|---|---|
| 🧠 | Going for a walk |
| 🧠✨ | Looking at a photo of a meadow |
| 🧠⚡ | A meadow in your terminal, drawn in braille |
| 🌌🧠 | A GPU meadow in your side bar that copies the live weather of a city you are not in, with a hedgehog that has opinions about you |

## What you get

| | |
|---|---|
| 🌾 **Grass that answers your hand** | A thousand-odd blades on springs. Brush them, press them flat, cut them, water them, and watch them grow back |
| 🌍 **Twelve real places** | From the Highveld to Hokkaido, each with its own grass, light and resident animal |
| 🌦️ **The real sky** | Type a city and the meadow copies its weather, wind direction and time of day |
| 🦔 **An animal that learns you** | Keep still and it comes over. Stroke it and it trusts you. Rush it and it bolts, curls up or pounces, as its species does |
| 🏅 **A reason to come back** | Levels, a daily streak, quests, a stamp to earn in every region, thirteen badges and a weekly recap card |
| 🧘 **A break that pays** | A calm meter, deep breaths, and bonus XP for stepping outside while Claude is at its usage limit |
| 🔌 **Everywhere you work** | One progress file shared by the editor, the IDE, the terminal and Herdr, so your level and streak follow you |
| 🪶 **Light and private** | No account, no telemetry. No network at all unless you ask for live weather |
| 🤡 **A sense of proportion** | None. It has a release pipeline |

## Install

[![latest release](https://img.shields.io/github/v/release/sashveer-ramjathan/touch-grass?label=latest%20release&color=4f9644)](https://github.com/sashveer-ramjathan/touch-grass/releases/latest)

Pick where you want the meadow. Install as many as you like: they all share one progress file, so
your level and streak follow you around.

| You use | What you get | How | Needs |
|---|---|---|---|
| A terminal | `touchgrass`, the meadow drawn in text | [One command](#terminal) | Nothing |
| VS Code, Cursor, Windsurf, VSCodium | The meadow in a tab, the side bar or the bottom panel | [A `.vsix` file](#vs-code-and-its-forks) | VS Code 1.90 or later |
| A JetBrains IDE | The meadow in a tool window | [A plugin repository, or a zip](#jetbrains-ides) | A 2025.3.1 or later IDE |
| Claude Code | `/touch-grass:open`, and a nudge when a usage limit stops Claude | [Two commands](#claude-code) | The terminal program or the VS Code extension |
| Herdr | A stats panel and command palette entries | [One script](#herdr) | The terminal program |

Every release is on the [releases page](https://github.com/sashveer-ramjathan/touch-grass/releases/latest),
with a checksum for each file. Nothing needs an account.

### Terminal

**macOS and Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/sashveer-ramjathan/touch-grass/main/scripts/install.sh | sh
```

**Windows** (PowerShell)

```powershell
irm https://raw.githubusercontent.com/sashveer-ramjathan/touch-grass/main/scripts/install.ps1 | iex
```

Then run `touchgrass`. To leave, press `q`; to go outside, close the laptop.

The script downloads the latest release for your machine, refuses it unless it matches the published
checksum, installs it, and runs it once to prove it works. It goes into `~/.local/bin` on macOS and
Linux and `%LOCALAPPDATA%\Programs\touch-grass` on Windows. Run the same command again to update.
It is good manners to read a script from the internet before piping it into a shell:
[install.sh](scripts/install.sh), [install.ps1](scripts/install.ps1).

If your shell says `touchgrass: command not found`, that folder is not on your PATH yet. The script
tells you when that is the case and what to add; open a new terminal afterwards.

<details>
<summary><b>Options, a specific version, or doing it by hand</b></summary>

<br>

From a clone of this repository the scripts take options:

```sh
sh scripts/install.sh --version 1.0.1     # that release, not the latest
sh scripts/install.sh --to /some/folder   # somewhere other than ~/.local/bin
sh scripts/install.sh --from ./downloads  # from files you already downloaded; nothing is fetched
```

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Version 1.0.1
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -To D:\tools\touch-grass
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -AddToPath   # also put the folder on your PATH
```

By hand, download the file for your machine and `SHA256SUMS` from the
[releases page](https://github.com/sashveer-ramjathan/touch-grass/releases/latest):

| Your machine | File |
|---|---|
| Linux, Intel or AMD (any distribution; it is a static program) | `touchgrass-<version>-x86_64-unknown-linux-musl.tar.gz` |
| Mac with Apple silicon | `touchgrass-<version>-aarch64-apple-darwin.tar.gz` |
| Mac with Intel | `touchgrass-<version>-x86_64-apple-darwin.tar.gz` |
| Windows, Intel or AMD (and ARM, under emulation) | `touchgrass-<version>-x86_64-pc-windows-msvc.zip` |
| Linux on ARM | No build yet: [build it from source](#from-source) |

Check it, unpack it, and put `touchgrass` somewhere on your PATH:

```sh
sha256sum --check --ignore-missing SHA256SUMS   # macOS: shasum -a 256 --check --ignore-missing SHA256SUMS
tar -xzf touchgrass-*.tar.gz
```

</details>

### VS Code and its forks

The extension is not on the Marketplace yet, so it installs from a file:

1. Download `touch-grass-<version>.vsix` from the
   [latest release](https://github.com/sashveer-ramjathan/touch-grass/releases/latest).
2. Install it: in the Extensions view, open the `...` menu and choose **Install from VSIX...**
   Or from a terminal:

   ```sh
   code --install-extension touch-grass-1.0.1.vsix
   ```

   For a fork, use its own command in place of `code`: `cursor`, `windsurf` or `codium`.
3. Run **Touch Grass: Open the Meadow** from the command palette, or click the grass icon in the
   activity bar.

It is one file for every operating system. Settings live under `touchGrass.*`; the details are in
[shells/vscode](shells/vscode/README.md).

### JetBrains IDEs

**So that it updates by itself:** open **Settings | Plugins**, click the gear icon, choose
**Manage Plugin Repositories...** and add this address. Touch Grass then shows up in the Marketplace
tab like any other plugin, and the IDE offers each new version.

```
https://github.com/sashveer-ramjathan/touch-grass/releases/latest/download/updatePlugins.xml
```

**Or from a file:** download `touch-grass-intellij-<version>.zip` from the
[latest release](https://github.com/sashveer-ramjathan/touch-grass/releases/latest), then
**Settings | Plugins**, the gear icon, **Install Plugin from Disk...** Pick the zip as it is (do not
unpack it) and restart the IDE.

Either way, the meadow is under **View | Tool Windows | Touch Grass**.

<img src="docs/images/jetbrains.jpg" alt="The Touch Grass tool window in IntelliJ IDEA: the Highveld at midday, a meerkat standing in the grass, and the tools, region, weather and level along the bottom" width="100%">

Tried in IntelliJ IDEA 2026.2 on Windows, from version 1.0.2.

> [!NOTE]
> Version 1.0.1 does not open in IDEs from 2026.2 on, and later versions have a different plugin ID.
> If you installed 1.0.1, uninstall it before installing a later one, or the IDE loads both. If the
> plugin misbehaves in your IDE, [say how it went](https://github.com/sashveer-ramjathan/touch-grass/issues).

### Claude Code

Inside Claude Code:

```
/plugin marketplace add sashveer-ramjathan/touch-grass
/plugin install touch-grass@touch-grass
```

Then `/touch-grass:open`. It opens the meadow in VS Code if the extension is installed, and
otherwise the terminal program in a new window, so install one of those too. The nudge at a usage
limit appears in the status line; setting that up is in
[shells/claude-code](shells/claude-code/README.md).

### Herdr

Herdr shows the meadow by running the terminal program in a pane, so install the
[terminal program](#terminal) first. Then, from a clone of this repository (on Windows, in Git Bash):

```sh
sh shells/herdr/install.sh
```

It adds two command palette entries: one opens the meadow in a pane, the other a panel with your
level, streak and stamps. [shells/herdr](shells/herdr/README.md) has the rest.

### From source

For Linux on ARM, for the newest code, or because you like watching Rust compile.

```sh
git clone https://github.com/sashveer-ramjathan/touch-grass.git
cd touch-grass
rustup toolchain install   # the pinned toolchain and the WebAssembly target, from rust-toolchain.toml
```

| To build | You need |
|---|---|
| The terminal program | [Rust](https://rustup.rs); on Windows also the Visual Studio C++ Build Tools |
| The VS Code extension | Rust, and [Node](https://nodejs.org) 22 or later |
| The JetBrains plugin | Rust, and JDK 21 |

**The terminal program**, into `~/.cargo/bin`:

```sh
cargo install --path crates/grass-tui --locked
```

**The VS Code extension:**

```sh
bash scripts/build-web.sh
cd shells/vscode && npm ci && npm run package
code --install-extension touch-grass.vsix --force
```

**The JetBrains plugin**, as a zip in `shells/intellij/build/distributions` to
[install from disk](#jetbrains-ides):

```sh
bash scripts/build-web.sh
cd shells/intellij && ./gradlew buildPlugin
```

On Windows, run these in Git Bash. `scripts/build-web.sh` compiles the simulation to WebAssembly,
which the extension and the plugin both ship, so it comes first. The first Gradle run downloads an
IDE to compile against, which is more than a gigabyte of somebody else's grass.

If a company laptop refuses to run what it has just compiled, `scripts/in-docker.sh` builds in a
container instead; [INSTALL.md](INSTALL.md#when-the-machine-will-not-run-what-it-builds) says how.

### Check, update, remove

| | Check it worked | Update | Remove |
|---|---|---|---|
| Terminal | `touchgrass version` | Run the install command again | Delete the `touchgrass` program |
| VS Code | `code --list-extensions` lists `touch-grass.touch-grass` | Install the newer `.vsix` | `code --uninstall-extension touch-grass.touch-grass` |
| JetBrains | The tool window shows the meadow | By itself with the plugin repository; otherwise install the newer zip | **Settings \| Plugins** |
| Claude Code | `claude plugin list` | `claude plugin update touch-grass@touch-grass` | `claude plugin uninstall touch-grass@touch-grass` |
| Herdr | The script ends with `check passed` | `git pull`, then the script again | `sh shells/herdr/install.sh --remove` |

Installing, updating and removing never touch your progress. It lives in one file:
`%APPDATA%\touch-grass\state.json` on Windows, `~/Library/Application Support/touch-grass/state.json`
on macOS and `~/.local/state/touch-grass/state.json` on Linux.

### Or make a robot do it

Very much in the spirit of the thing. Open this repository in Claude Code, Codex, Cursor, Copilot,
Gemini CLI or another agent and say, naming the platform you want:

> *"Read INSTALL.md and install Touch Grass for VS Code."*

[INSTALL.md](INSTALL.md) is written for agents and people alike: every platform, from a release or
from source, with a check for each step and what to do when something is blocked.

### If it will not run

The programs are not code-signed yet. A managed Windows machine may block a program it has not seen
before, and macOS may refuse one that was downloaded with a browser; the install scripts say so when
it happens. The VS Code extension and the JetBrains plugin are not programs of their own and are not
affected. More in [INSTALL.md](INSTALL.md#if-something-is-blocked).

## The world

<img src="docs/images/regions.png" alt="Six meadows: Iceland in the snow at night, the Maasai Mara at dusk, the Highveld in a storm, Hokkaido in the rain, the Swiss Alps at dawn and Rottnest Island by day" width="100%">

Twelve regions, each with its own grass (height, density, stiffness, seed heads), an animal that
lives there, and a stamp you earn by doing the thing that place is known for. Yes, the grass has a
stiffness parameter per country. No, nobody asked.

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
every quarter of an hour. This means you can sit indoors, in the rain, watching it rain on fake grass
in a city where it is also raining. We consider this the intended experience.

## The game

<img src="docs/images/guide.png" alt="The field guide: this week's recap card, today's quests, the region's quests and the regions visited" width="88%">

- **Three tools.** The hand brushes and presses, the shears cut, and the watering can (from level 2)
  waters.
- **The resident.** Keep your hand still and it may come over. Stroke it gently and trust builds, and
  that trust is remembered per region. Move too fast and a meerkat goes down its burrow, a hedgehog
  curls up, a serval pounces. The quokka is simply friendly, because quokkas are. The hedgehog is
  the only reviewer who will never approve you on the first pass.
- **Calm.** Slow, steady movement fills the calm meter and thrashing drains it. A full meter is a
  deep breath, which pays more than anything else and which some stamps ask for.
- **Quests.** Three new ones a day and five for each region. Finish all five in a region and its
  stamp turns gold.
- **The field guide** (`G`) shows quests, stamps, regions and badges, and **this week's recap**: a
  card you can copy or save as a picture.
- **Sound** is synthesized (wind, rain, the brush of grass, a purr) and stays off until you turn it
  on (`M`), so the meadow will not out you in a meeting.
- **A streak**, because nothing says "relax" like an obligation to relax every day.

<div align="center">
<img src="docs/images/recap-card.png" alt="The weekly recap card: outside 5 days of the last 7, with a bar for each day and the week's totals" width="62%">
</div>

### In the terminal

The same meadow drawn in braille, driven by the mouse, at 30 frames a second by default. Braille was
invented so that people could read by touch. We are using it so that you can touch by reading.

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

## Is there any science to this

Annoyingly, a bit.

- **40 seconds of meadow helps.** In a University of Melbourne experiment, 150 students did a dull
  attention task and took a 40-second break half-way, looking at a city roof that was either bare
  concrete or covered in a flowering meadow. The meadow group made fewer mistakes afterwards
  ([Lee et al., 2015](https://doi.org/10.1016/j.jenvp.2015.04.003)). They were shown the meadow.
  They did not go to it. We feel seen.
- **Fake nature does lower stress.** A 2024 meta-analysis of ten studies found digital nature
  (pictures, videos, 360° scenes) reduced stress about as much as the real setting it copied
  ([Fan & Baharum, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11426060/)). Ten small studies,
  so hold that loosely.
- **Real nature still wins on mood.** When the same place was tried in person and as a simulation,
  good mood went up outdoors and did not in the simulation
  ([Browning et al., 2020](https://doi.org/10.3389/fpsyg.2020.02200)).

So the honest ranking is: a real meadow, then a fake meadow, then a concrete roof. Touch Grass is
aiming squarely for second place. It is a 40-second break that happens to live where you already
are, and it is not a substitute for the walk. Go on the walk as well.

## How it works

Now the part where a joke gets an architecture diagram.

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

<div align="center">
<img src="docs/images/meme-limit.png" alt="Claude: you have reached your usage limit, it resets in 3 hours. Me, who built an entire meadow for this exact moment: a meadow in the Swiss Alps at dawn, with a marmot" width="52%">
</div>

The best time to go outside is when your AI has stopped answering. The plugin notices, and says so.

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
line. One limit pays once, so no, you cannot farm XP by getting rate-limited on purpose. We checked.

### What touches the network

| When | Goes to | What is sent |
|---|---|---|
| You set a city | [Open-Meteo](https://open-meteo.com) (no account or key) | The city name, then its coordinates |
| You choose "Find me" or `--locate` | [GeoJS](https://www.geojs.io) | One request; it sees your IP address as any site does |
| Otherwise | Nowhere | Nothing |

### From commit to release

```mermaid
flowchart LR
    C["Push or<br/>pull request"] --> PI["Nothing personal?<br/>files, messages,<br/>names on commits"]
    PI --> CI
    subgraph CI["ci"]
        direction LR
        L1["fmt + clippy"]
        T1["tests on Linux,<br/>Windows, macOS"]
        W1["web bundle, and the<br/>extension inside a<br/>real VS Code"]
        P1["plugin, Herdr mod,<br/>install scripts"]
        J1["JetBrains plugin"]
    end
    CI --> RP{{"Release pull request:<br/>next version + changelog"}}
    RP -- "merged" --> VC["Versions agree<br/>in every file?"]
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
│   ├── check-pi.mjs                stops anything personal before it is published
│   ├── private-words.sh            a wizard for the words that check cannot know are yours
│   └── tests/                      the install scripts, tested against made-up releases
├── docs/
│   ├── images/                 the pictures in this README
│   └── prototype/              the plan page and the browser sketch the design was tuned in
├── .github/workflows/          ci.yml and release.yml
├── .claude-plugin/             the marketplace file that makes the repository installable
├── INSTALL.md                  install instructions an agent or a person can follow
├── LICENSE                     MIT: do what you like with it, grass included
└── AGENTS.md                   how to work on the code (CLAUDE.md and GEMINI.md point here)
```

Each shell has its own README: [vscode](shells/vscode/README.md) ·
[intellij](shells/intellij/README.md) · [herdr](shells/herdr/README.md) ·
[claude-code](shells/claude-code/README.md).

### The over-engineering report

| | |
|---|---|
| Lines of Rust written so that nobody has to stand up | 7,770 |
| Lines of JavaScript, for the people who wanted it in the editor | 4,223 |
| Lines of Kotlin, for the people who wanted it in the *other* editor | 2,225 |
| Automated tests | More than 200 |
| Operating systems it is tested on | 3 |
| Places it runs | 5 |
| Diagrams in this README | 7 |
| Blades of real grass harmed | 0 |
| Times the author could have just gone outside | Not tracked, for the author's protection |

## FAQ

**Is this a joke?**<br>
Yes.

**Is it tested on three operating systems, with a release pipeline and checksums?**<br>
Also yes. The joke is load-bearing.

**Does this count as touching grass?**<br>
No. See the warning at the top, and the dictionary.

**Why Rust?**<br>
The grass needed to be memory safe. Also, one core compiles to a terminal program and to
WebAssembly, which is how the same meadow turns up in five places.

**Why does the animal run away from me?**<br>
You moved too fast. This is also why real animals run away from you.

**Why is there a calm meter in a developer tool?**<br>
Have you met developers.

**Can I lose my streak?**<br>
Yes. Miss a day and it resets. We agree this is a slightly stressful feature for a relaxation app,
and we have decided to find that funny.

**Does it phone home?**<br>
No. It talks to a weather service only if you give it a city. See
[What touches the network](#what-touches-the-network).

**My manager asked what I am doing.**<br>
You are running an attention-restoration micro-break, as studied at the University of Melbourne.
Send them the science section.

**Will you add trees?**<br>
The project is called Touch Grass.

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
[AGENTS.md](AGENTS.md) lists what is easy to get wrong, and [CONTRIBUTING.md](CONTRIBUTING.md) says how
to send a change.

> [!TIP]
> On a managed Windows machine a security policy may stop freshly compiled programs from running
> ("Access is denied" on a build script). `scripts/in-docker.sh` runs any command in a Linux Rust
> container instead: `scripts/in-docker.sh cargo test --workspace`, or
> `scripts/in-docker.sh cargo run --release -p grass-tui` to play there.
> `shells/intellij/in-docker.sh` does the same for Gradle.

### Versions and releases

Nobody types a version number. Pull requests are squash-merged and their titles are
[conventional commits](https://www.conventionalcommits.org), and that is all the release needs:

```mermaid
flowchart LR
    PR["Pull request<br/>fix: ... or feat: ..."] -- "squash merge" --> M["main"]
    M --> RP["Release pull request<br/>next version + changelog,<br/>kept up to date"]
    RP -- "you merge it" --> B["Build 4 terminal targets,<br/>the .vsix, the plugin zip"]
    B --> R(["GitHub release<br/>+ checksums + update feed"])
    R --> U["Marketplace, Open VSX<br/>(when tokens are set)"]
```

| Title | Next version |
|---|---|
| `fix: ...` | patch: 0.1.0 to 0.1.1 |
| `feat: ...` | minor: 0.1.0 to 0.2.0 |
| `feat!: ...` or a `BREAKING CHANGE:` footer | major, once past 1.0 (minor before it) |
| `docs:` `test:` `ci:` `chore:` `refactor:` | none on its own |

The release pull request also carries the version to every file that holds it (Cargo, the
extension, both plugins); `node scripts/version.mjs check` fails CI if they ever disagree. Merging
it builds everything first and only then publishes, so a release is never half-empty. Running the
`release` workflow by hand builds the same files and attaches them to the run without publishing.

### Staying up to date

| Where | How a new version reaches you |
|---|---|
| Terminal | Run the install script again |
| VS Code | Automatic from the Marketplace or Open VSX, once it is published there; by hand from the `.vsix` until then |
| JetBrains IDEs | Automatic, if you add the [update feed](INSTALL.md#jetbrains-ides) as a plugin repository |
| Claude Code | `claude plugin update touch-grass@touch-grass`, or auto-update for the marketplace |
| Herdr | `git pull` and run `shells/herdr/install.sh` again |

## Decisions

| Question | Decision |
|---|---|
| Art style | Flat vector shapes with soft gradients, generated in code. No image files in the game. |
| Location | You type a city. Looking it up from your IP address is opt-in. |
| Herdr | The meadow is the terminal app in a pane; a small mod shows stats and opens it. |
| Claude Code limit nudge | It offers to open the meadow; a setting can make it open unasked. |
| First version | Every host in the plan. |
| Should this exist | No. Shipping anyway. |

## Coming soon

What is planned, in no promised order. The grass grows when it grows.

| | | |
|---|---|---|
| 🌺 **Places that are somewhere** | Flora that really grows in each region, more animals than the one resident, and a landmark or two, so a meadow reads as its place at a glance | [#25](https://github.com/sashveer-ramjathan/touch-grass/issues/25) |
| 🏔️ **Deeper backdrops** | More behind the meadow: layered distance, skies and light with more in them | [#22](https://github.com/sashveer-ramjathan/touch-grass/issues/22) |
| 💧 **Water you can see** | Pouring, splashing, wet ground, and grass and flowers that show they were watered | [#26](https://github.com/sashveer-ramjathan/touch-grass/issues/26) |
| 🐾 **Residents that say more** | Clearer reactions to what you do, and reactions to the shears and the watering can, each species in its own way | [#24](https://github.com/sashveer-ramjathan/touch-grass/issues/24), [#26](https://github.com/sashveer-ramjathan/touch-grass/issues/26) |
| 🥕 **Feeding, and more to do together** | New ways to spend time with the resident. Planned for the next major version | [#23](https://github.com/sashveer-ramjathan/touch-grass/issues/23) |
| 🔏 **Signed builds** | Finding out how to sign every file a release holds, so fewer machines refuse to run them | [#27](https://github.com/sashveer-ramjathan/touch-grass/issues/27) |
| 🧪 **A test inside a real IDE** | The JetBrains plugin opened in a running IDE by CI, as the VS Code extension already is | [#29](https://github.com/sashveer-ramjathan/touch-grass/issues/29) |
| 🩹 **A kinder Herdr message** | A plain sentence, not a raw error, when the terminal app is not installed | [#21](https://github.com/sashveer-ramjathan/touch-grass/issues/21) |

Have an idea? [Open an issue](https://github.com/sashveer-ramjathan/touch-grass/issues).

## Roadmap

- [x] **M0 Repository and pipelines:** the repository, workspace, CI on Linux, Windows and macOS, release pipeline.
- [ ] **M1 Grass in the terminal:** live `touchgrass` with brushing, cutting, regrowth, wind, weather and one animal (done); checking mouse-motion reporting inside Herdr, VS Code and JetBrains terminals (to do).
- [x] **M2 Grass in VS Code:** GPU renderer on the WebAssembly core, software fallback, the extension with settings, shared progress, a status bar item and an integration test that opens it inside a real VS Code.
- [x] **M3 The world:** twelve regions and their animals' behaviour, live weather for a city, and the opt-in lookup of your city from your IP address.
- [x] **M4 The game:** shared state file, tools, XP, friendship, the calm meter and deep breaths, badges, a stamp for each region, five quests a region and three a day, the field guide, and bonus XP for a break taken while Claude is at its limit.
- [x] **M5 JetBrains, the Herdr panel and the Claude Code plugin:** the Claude Code plugin, the Herdr mod and the JetBrains plugin, which first opened in a running IDE with version 1.0.2.
- [x] **M6 Polish:** the weekly recap, sound, install scripts and install instructions an agent can follow, and the first tagged release.
- [ ] **M7 Go outside:** blocked. No owner.

## Licence

[MIT](LICENSE). Use it, change it, ship it; keep the notice. The grass is provided "as is", without
warranty of any kind, including that it counts as going outside.
