# Installing Touch Grass

This file is written so that a coding agent can follow it. If you are a person, the quickest way
to install is to open this repository in your agent (Claude Code, Codex, Cursor, Copilot, Gemini
CLI or another) and say:

> Read INSTALL.md and install Touch Grass for VS Code.

Swap in the platform you want: **the terminal**, **VS Code** (or Cursor, Windsurf, VSCodium),
**a JetBrains IDE**, **Herdr**, or **Claude Code**. You can name several. Everything below also
works typed by hand.

## For the agent: how to use this file

1. **Find out which platforms the person wants.** If they did not say, ask once, offering the list
   in [Platforms](#platforms). Do not install platforms they did not ask for.
2. **Work out the machine**: operating system and CPU (`uname -sm`, or on Windows
   `$env:PROCESSOR_ARCHITECTURE`), and which of `gh`, `code`, `cargo`, `node`, `docker` exist.
3. **Choose the source**: a release if there is one ([From a release](#from-a-release)), otherwise
   build it ([From source](#from-source)).
4. **Follow the section for each platform**, then run its **Check** and tell the person what was
   installed, where, and what they have to do themselves (a restart, a reload, a setting).

Rules that hold throughout:

- **Ask before changing anything outside this repository that the steps do not name**: the PATH,
  shell profiles, editor settings, `~/.claude/settings.json`, Herdr layouts or keys.
- **Verify before you run.** The install scripts check each download against the release's
  `SHA256SUMS`. If you download by hand, check it yourself and stop on a mismatch.
- **Do not work around security software.** The programs are not code-signed. If an antivirus or
  company policy blocks one, say so and stop; see [If something is blocked](#if-something-is-blocked).
- **Do not start graphical applications** (an editor, an IDE, Herdr) from your own shell to "test"
  the install. They inherit your environment. Run the Check commands and ask the person to open it.
- **Send nothing about the person anywhere.** No step here needs a name, an e-mail address or a
  location. Live weather is optional and is set up by the person, in the meadow.
- The repository is **private**. Downloads need the GitHub CLI signed in as someone with access
  (`gh auth status`). Do not ask for, print or store a token.

## Platforms

| Platform | What gets installed | Needs |
| --- | --- | --- |
| [Terminal](#terminal) | The `touchgrass` program: the meadow drawn in the terminal | Nothing else |
| [VS Code](#vs-code-cursor-windsurf-vscodium) and its forks | The Touch Grass extension: the meadow in a tab, the side bar and the bottom panel | VS Code 1.90 or later |
| [JetBrains IDEs](#jetbrains-ides) | The Touch Grass plugin: the meadow in a tool window | A 2025.3 or later IDE |
| [Herdr](#herdr) | A stats panel and command palette entries | Herdr, and the terminal program |
| [Claude Code](#claude-code) | A plugin: `/touch-grass:open`, a nudge when a usage limit stops Claude | Claude Code; works best with the terminal program or the VS Code extension |

All of them share one progress file, so the level and streak are the same everywhere. They can be
installed in any combination.

## From a release

```sh
gh release list --repo sashveer-ramjathan/touch-grass --limit 5
```

If that lists nothing, there is no release yet: go to [From source](#from-source). A release holds:

| File | For |
| --- | --- |
| `touchgrass-<version>-x86_64-unknown-linux-gnu.tar.gz` | Terminal, Linux on Intel/AMD |
| `touchgrass-<version>-aarch64-apple-darwin.tar.gz` | Terminal, Mac with Apple silicon |
| `touchgrass-<version>-x86_64-apple-darwin.tar.gz` | Terminal, Mac with Intel |
| `touchgrass-<version>-x86_64-pc-windows-msvc.zip` | Terminal, Windows |
| `touch-grass-<version>.vsix` | VS Code and its forks |
| `touch-grass-intellij-<version>.zip` | JetBrains IDEs |
| `SHA256SUMS` | The checksum of each file above |

There is no build for Linux on ARM or Windows on ARM: build the terminal program from source there.
The extension and the plugin are the same file on every system.

### Terminal

macOS and Linux:

```sh
sh scripts/install.sh                    # the latest release, into ~/.local/bin
sh scripts/install.sh --version 0.1.0    # a given release
sh scripts/install.sh --to /some/folder  # somewhere else
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1               # into %LOCALAPPDATA%\Programs\touch-grass
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -AddToPath    # and put that folder on the user PATH
```

Both download with `gh`, check the checksum, install, and run the program once. If the person has
the release files already, pass the folder with `--from DIR` (`-From DIR`) and nothing is downloaded.
The scripts say when the folder is not on the PATH. Adding it is the person's choice: ask, then use
`-AddToPath` on Windows, or add `export PATH="$HOME/.local/bin:$PATH"` to their shell profile.

**Check:** `touchgrass version` prints `touchgrass <version>`. `touchgrass preview` prints one
frame of the meadow as text without taking over the terminal. Do not run plain `touchgrass` from an
agent's shell: it is a full-screen program that waits for a person. Tell them to run it.

### VS Code, Cursor, Windsurf, VSCodium

```sh
mkdir -p /tmp/touch-grass && cd /tmp/touch-grass
gh release download --repo sashveer-ramjathan/touch-grass --pattern 'touch-grass-*.vsix' --pattern SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS      # macOS: shasum -a 256 --check --ignore-missing SHA256SUMS
code --install-extension touch-grass-*.vsix --force
```

On Windows use a scratch folder under `$env:TEMP`, and compare `Get-FileHash` with the line in
`SHA256SUMS`. For a fork, use its own command in place of `code`: `cursor`, `windsurf` or `codium`.
If the command is not found, the editor's command line tool is not on the PATH; the person can
install the file from inside the editor instead (Extensions view, `...` menu, **Install from VSIX**).

**Check:** `code --list-extensions` includes `touch-grass.touch-grass`. Tell the person to run
**Developer: Reload Window** if the editor was open, then **Touch Grass: Open the Meadow** from the
command palette. Settings are under `touchGrass.*`; see [shells/vscode](shells/vscode/README.md).

### JetBrains IDEs

```sh
mkdir -p /tmp/touch-grass && cd /tmp/touch-grass
gh release download --repo sashveer-ramjathan/touch-grass --pattern 'touch-grass-intellij-*.zip' --pattern SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS
```

Then the person installs it, because the IDE has to do this itself: **Settings | Plugins**, the gear
icon, **Install Plugin from Disk...**, choose the zip (do not unpack it), restart the IDE, and open
**View | Tool Windows | Touch Grass**. Tell them the full path of the zip.

**Check:** you cannot check this from a shell. Ask the person whether the tool window shows the
meadow. This plugin has been built and unit-tested but, as of its first version, not yet tried in a
running IDE; if it does not work, say so plainly and point them at
[shells/intellij](shells/intellij/README.md), "What is tested, and what is not".

### Herdr

Herdr shows the meadow by running the terminal program in a pane, so install [Terminal](#terminal)
first. Then, from this repository:

```sh
sh shells/herdr/install.sh            # copies the mod into ~/.config/herdr-app/mods/touch-grass
sh shells/herdr/install.sh --remove   # takes it out again
```

`HERDR_APP_HOME` says where Herdr's home is, if it is elsewhere. The mod docks itself nowhere: it
adds two command palette entries (**Touch Grass: open the meadow**, **Touch Grass: streak and
stamps**). Putting its panel in a layout or binding a key changes the person's own Herdr files, so
ask first; [shells/herdr](shells/herdr/README.md) has the lines to add. Never start or restart Herdr
from your shell.

**Check:** the script ends with `check passed`. If `herdr-app` is not on the PATH it says the mod was
not checked, which is fine; Herdr loads a new mod at once and reports problems in `herdr-app status`.

### Claude Code

This one is a Claude Code plugin, so it applies only when the person uses Claude Code. Other agents
can install every other platform but have no equivalent of this.

```sh
claude plugin marketplace add sashveer-ramjathan/touch-grass
claude plugin install touch-grass@touch-grass
```

From a clone, give the clone's path in place of `sashveer-ramjathan/touch-grass`. Inside Claude Code
the same two commands are `/plugin marketplace add ...` and `/plugin install touch-grass@touch-grass`.
The person then runs `/reload-plugins` or starts a new session.

`/touch-grass:open` opens the meadow in VS Code if the extension is installed, otherwise the
terminal program in a new window, so install one of those too. The nudge at a usage limit shows in
the status line, which a plugin cannot set for itself: adding it means editing
`~/.claude/settings.json`, so ask first, then follow "The status line" in
[shells/claude-code](shells/claude-code/README.md).

**Check:** `claude plugin list` shows `touch-grass`. On Windows the plugin's scripts need Git Bash.

## From source

Use this when there is no release, when the machine has no released build, or when the person asks
for the current code. Clone the repository first if you are not already in it:

```sh
gh repo clone sashveer-ramjathan/touch-grass && cd touch-grass
```

| To build | You need |
| --- | --- |
| The terminal program | Rust (`rustup`; the toolchain is pinned by `rust-toolchain.toml`) |
| The VS Code extension | Rust, and Node 22 or later |
| The JetBrains plugin | Rust, and JDK 21 |

If something is missing, tell the person what and how to get it (https://rustup.rs,
https://nodejs.org); do not install toolchains without asking. Where freshly compiled programs are
not allowed to run on the machine itself, Docker does every build below: put `scripts/in-docker.sh`
in front of the Rust commands and `shells/intellij/in-docker.sh` in front of the Gradle ones. The
Linux program that Docker builds only runs on Linux, so on such a Windows or Mac machine the
extension and the plugin can be built this way but the terminal program has to come from a release.

```sh
# The terminal program, into ~/.cargo/bin
cargo install --path crates/grass-tui --locked

# The VS Code extension
scripts/build-web.sh
(cd shells/vscode && npm ci && npm run package && code --install-extension touch-grass.vsix --force)

# The JetBrains plugin: shells/intellij/build/distributions/touch-grass-<version>.zip
scripts/build-web.sh
(cd shells/intellij && ./gradlew buildPlugin)
```

`scripts/build-web.sh` compiles the simulation to WebAssembly into `web/pkg`, which the extension
and the plugin both ship; run it once before either. The first Gradle run downloads an IDE to
compile against (more than a gigabyte). Herdr and Claude Code are installed straight from the
clone, as in their sections above. Then run the same **Check** as for a release.

## After installing

- **Progress** lives in one file that every platform shares: `%APPDATA%\touch-grass\state.json` on
  Windows, `~/Library/Application Support/touch-grass/state.json` on macOS,
  `~/.local/state/touch-grass/state.json` on Linux. `TOUCHGRASS_STATE` moves it. Installing or
  updating never touches it.
- **To update**, run the same steps again; each replaces what is there.
- **To remove**: delete the `touchgrass` program; `code --uninstall-extension touch-grass.touch-grass`;
  remove the plugin in the JetBrains plugin settings; `sh shells/herdr/install.sh --remove`;
  `claude plugin uninstall touch-grass@touch-grass`. Delete the progress folder only if the person
  asks you to: it is their level, streak and stamps.

## If something is blocked

- **"would not run" after installing the terminal program on Windows.** The program is not signed,
  and a managed machine may block programs it has not seen before (an attack surface reduction rule
  in Microsoft Defender, for example). That is the machine owner's policy. Do not disable, exclude or
  bypass it; tell the person, and offer the VS Code extension or the JetBrains plugin, which are not
  programs of their own and are not affected.
- **macOS says the program cannot be opened.** Files fetched with `gh` or `curl` are not
  quarantined, so this usually means it was downloaded with a browser. Install it with
  `scripts/install.sh` instead; removing the quarantine flag by hand is the person's call, not yours.
- **`gh` says "not found" or 404.** The repository is private: the signed-in account needs access
  (`gh auth status` shows which account that is).
- **`touchgrass: command not found`** right after installing. The folder is not on the PATH, or the
  terminal was open before it was added. Open a new terminal, or run it by its full path.
- **The meadow is blank in VS Code or a JetBrains IDE.** It falls back to software drawing when the
  GPU is not available; set the renderer to `software` in the settings to force that, and report
  what the status line or notification says.
