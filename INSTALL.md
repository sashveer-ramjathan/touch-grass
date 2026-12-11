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
- **Downloads are public and need no account.** Nothing here needs a token: do not ask for one,
  print one or store one.
- **Windows has two shells.** Lines marked `sh` or `bash` need Git Bash (Git for Windows), not
  PowerShell; lines marked `powershell` need PowerShell. Write paths with forward slashes, which
  both accept. When you give the person a path, give the Windows form (`cygpath -w` in Git Bash).

## Platforms

| Platform | What gets installed | Needs |
| --- | --- | --- |
| [Terminal](#terminal) | The `touchgrass` program: the meadow drawn in the terminal | Nothing else |
| [VS Code](#vs-code-cursor-windsurf-vscodium) and its forks | The Touch Grass extension: the meadow in a tab, the side bar and the bottom panel | VS Code 1.90 or later |
| [JetBrains IDEs](#jetbrains-ides) | The Touch Grass plugin: the meadow in a tool window | A 2025.3.1 or later IDE |
| [Herdr](#herdr) | A stats panel and command palette entries | Herdr, and the terminal program |
| [Claude Code](#claude-code) | A plugin: `/touch-grass:open`, a nudge when a usage limit stops Claude | Claude Code; works best with the terminal program or the VS Code extension |

All of them share one progress file, so the level and streak are the same everywhere. They can be
installed in any combination. Herdr and Claude Code start the terminal program by name, so for those
two `touchgrass` has to be on the PATH.

## From a release

```sh
curl -fsSLI -o /dev/null -w '%{url_effective}\n' https://github.com/sashveer-ramjathan/touch-grass/releases/latest
```

If the address that prints ends in `/releases/tag/v<version>`, that is the latest release. If it
ends in `/releases`, there is no release yet: go to [From source](#from-source). A release holds:

| File | For |
| --- | --- |
| `touchgrass-<version>-x86_64-unknown-linux-musl.tar.gz` | Terminal, Linux on Intel/AMD (static: any distribution) |
| `touchgrass-<version>-aarch64-apple-darwin.tar.gz` | Terminal, Mac with Apple silicon |
| `touchgrass-<version>-x86_64-apple-darwin.tar.gz` | Terminal, Mac with Intel |
| `touchgrass-<version>-x86_64-pc-windows-msvc.zip` | Terminal, Windows |
| `touch-grass-<version>.vsix` | VS Code and its forks |
| `touch-grass-intellij-<version>.zip` | JetBrains IDEs |
| `updatePlugins.xml` | A feed a JetBrains IDE reads to update the plugin by itself |
| `SHA256SUMS` | The checksum of each file above |

There is no build for Linux on ARM: build the terminal program from source there. Windows on ARM
gets the Intel/AMD build, which runs under emulation. The extension and the plugin are the same file
on every system.

Download into a new, empty folder each time (`gh` will not overwrite a file that is already there),
somewhere the person can find it again, such as `~/Downloads/touch-grass-<version>`.

### Terminal

macOS and Linux:

```sh
sh scripts/install.sh                    # the latest release, into ~/.local/bin
sh scripts/install.sh --version 1.0.1    # a given release
sh scripts/install.sh --to /some/folder  # somewhere else
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File scripts/install.ps1               # into %LOCALAPPDATA%\Programs\touch-grass
powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -AddToPath    # and put that folder on the user PATH
```

`-ExecutionPolicy Bypass` applies to that one run only. If a company policy still refuses to run the
script, stop and say so; do not change the policy.

Both download the release over HTTPS (no account, no GitHub CLI), check the checksum, install, and
run the program once. Without a clone, the same scripts run straight from GitHub:

```sh
curl -fsSL https://raw.githubusercontent.com/sashveer-ramjathan/touch-grass/main/scripts/install.sh | sh
```

```powershell
irm https://raw.githubusercontent.com/sashveer-ramjathan/touch-grass/main/scripts/install.ps1 | iex
```

Piping a script from the internet into a shell runs whatever it says, so read it first if the
person has not said they trust this repository, and prefer the clone when there is one. If the person has
the release files already, pass the folder with `--from DIR` (`-From DIR`) and nothing is downloaded.
The scripts say when the folder is not on the PATH. Adding it is the person's choice: ask, then use
`-AddToPath` on Windows, or add `export PATH="$HOME/.local/bin:$PATH"` to their shell profile.

**Check:** `touchgrass version` prints `touchgrass <version>`. `touchgrass preview` prints one
frame of the meadow as text without taking over the terminal. Do not run plain `touchgrass` from an
agent's shell: it is a full-screen program that waits for a person. Tell them to run it.

### VS Code, Cursor, Windsurf, VSCodium

```sh
dir="$HOME/Downloads/touch-grass-$(date +%Y%m%d-%H%M%S)" && mkdir -p "$dir" && cd "$dir"
gh release download --repo sashveer-ramjathan/touch-grass --pattern 'touch-grass-*.vsix' --pattern SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS      # macOS: shasum -a 256 --check --ignore-missing SHA256SUMS
code --install-extension "$(ls touch-grass-*.vsix)" --force
```

In PowerShell:

```powershell
$dir = Join-Path $env:USERPROFILE "Downloads\touch-grass-$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory $dir | Out-Null; Set-Location $dir
gh release download --repo sashveer-ramjathan/touch-grass --pattern 'touch-grass-*.vsix' --pattern SHA256SUMS
$file = Get-ChildItem touch-grass-*.vsix
$want = (Select-String -Path SHA256SUMS -Pattern ([regex]::Escape($file.Name))).Line.Split(' ')[0]
if ((Get-FileHash $file -Algorithm SHA256).Hash -ne $want) { throw 'checksum mismatch: stop' }
code --install-extension $file.FullName --force
```

For a fork, use its own command in place of `code`: `cursor`, `windsurf` or `codium`.
If the command is not found, the editor's command line tool is not on the PATH; the person can
install the file from inside the editor instead (Extensions view, `...` menu, **Install from VSIX**).

**Check:** `code --list-extensions` includes `touch-grass.touch-grass`. Tell the person to run
**Developer: Reload Window** if the editor was open, then **Touch Grass: Open the Meadow** from the
command palette. Settings are under `touchGrass.*`; see [shells/vscode](shells/vscode/README.md).

### JetBrains IDEs

```sh
dir="$HOME/Downloads/touch-grass-$(date +%Y%m%d-%H%M%S)" && mkdir -p "$dir" && cd "$dir"
gh release download --repo sashveer-ramjathan/touch-grass --pattern 'touch-grass-intellij-*.zip' --pattern SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS      # macOS: shasum -a 256 --check --ignore-missing SHA256SUMS
```

In PowerShell, use the block under VS Code with `touch-grass-intellij-*.zip` as the pattern and
without its last line.

For updates that arrive by themselves, the person can instead add this address under **Settings |
Plugins**, the gear icon, **Manage Plugin Repositories...**, and then install Touch Grass from the
Marketplace tab like any other plugin:

```
https://github.com/sashveer-ramjathan/touch-grass/releases/latest/download/updatePlugins.xml
```

Otherwise the person installs the zip, because the IDE has to do this itself: **Settings | Plugins**, the gear
icon, **Install Plugin from Disk...**, choose the zip (do not unpack it), restart the IDE, and open
**View | Tool Windows | Touch Grass**. Tell them the full path of the zip, in the form their system
uses (`C:\Users\...` on Windows, not `/c/Users/...`).

**Check:** you cannot check this from a shell. Ask the person whether the tool window shows the
meadow. From version 1.0.2 the plugin is known to work in a 2026.2 IDE; version 1.0.1 does not open
there and has to be uninstalled first. If it does not work, say so plainly and point them at
[shells/intellij](shells/intellij/README.md), "What is tested, and what is not".

### Herdr

Herdr shows the meadow by running the terminal program in a pane, so install [Terminal](#terminal)
first and make sure `touchgrass` is on the PATH (ask, then add it; Herdr sees a new PATH only after
the person restarts it). Then, from this repository (on Windows, in Git Bash):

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
If the script says there is no mods folder, Herdr is not installed or has never been started: tell
the person, and do not create the folder yourself. The panel reads the progress file from its usual
place and does not follow `TOUCHGRASS_STATE`.

### Claude Code

This one is a Claude Code plugin, so it applies only when the person uses Claude Code. Other agents
can install every other platform but have no equivalent of this.

```sh
claude plugin marketplace add sashveer-ramjathan/touch-grass
claude plugin install touch-grass@touch-grass
```

Prefer the repository name, so the plugin keeps working if the clone moves; Claude Code fetches it
with the person's git credentials (`gh auth setup-git` sets those up from the GitHub CLI's sign-in,
and changes their git configuration, so ask first). If that is not possible, give the clone's path in
its place, with forward slashes. Inside Claude Code the same two commands are
`/plugin marketplace add ...` and `/plugin install touch-grass@touch-grass`. The person then runs
`/reload-plugins` or starts a new session. Installing records the plugin in
`~/.claude/settings.json`; that is expected and needs no separate question.

`/touch-grass:open` opens the meadow in VS Code if the extension is installed, otherwise the
terminal program in a new window, so install one of those too. The nudge at a usage limit shows in
the status line, which a plugin cannot set for itself: adding it means editing
`~/.claude/settings.json`, so ask first, then follow "The status line" in
[shells/claude-code](shells/claude-code/README.md).

**Check:** `claude plugin list` shows `touch-grass`. On Windows the plugin's scripts need Git Bash.
Do not run `/touch-grass:open` yourself to test it: it opens a window. For the terminal fallback,
`touchgrass` has to be on the PATH.

## From source

Use this when there is no release, when the machine has no released build, or when the person asks
for the current code. Clone the repository first if you are not already in it:

```sh
gh repo clone sashveer-ramjathan/touch-grass && cd touch-grass
```

| To build | You need |
| --- | --- |
| The terminal program | Rust (`rustup`), and on Windows the Visual Studio C++ Build Tools |
| The VS Code extension | Rust, and Node 22 or later |
| The JetBrains plugin | Rust, and JDK 21 |

If something is missing, tell the person what and how to get it (https://rustup.rs,
https://nodejs.org); do not install toolchains without asking. Run these from the repository's top
folder; on Windows, in Git Bash.

```sh
rustup toolchain install          # the pinned toolchain and the WebAssembly target, from rust-toolchain.toml

# The terminal program, into ~/.cargo/bin
cargo install --path crates/grass-tui --locked

# The VS Code extension
bash scripts/build-web.sh
(cd shells/vscode && npm ci && npm run package && code --install-extension touch-grass.vsix --force)

# The JetBrains plugin: shells/intellij/build/distributions/touch-grass-<version>.zip
bash scripts/build-web.sh
(cd shells/intellij && ./gradlew buildPlugin)
```

`scripts/build-web.sh` compiles the simulation to WebAssembly into `web/pkg`, which the extension
and the plugin both ship; run it once before either. Always run `npm run package` before installing:
a `touch-grass.vsix` left in the folder from an earlier build is out of date. The first Gradle run
downloads an IDE to compile against (more than a gigabyte). Herdr and Claude Code are installed
straight from the clone, as in their sections above. Then run the same **Check** as for a release.

### When the machine will not run what it builds

On a managed machine a build can fail with "Access is denied" on a build script, or a program you
have just built can be blocked. That is a security policy: stop, tell the person, and ask whether to
build in Docker instead. With Docker, nothing compiled runs on the machine itself:

```sh
scripts/in-docker.sh scripts/build-web.sh                   # the WebAssembly core, into web/pkg
(cd shells/vscode && npm ci && npm run package)             # Node is not affected; then install the .vsix as above
shells/intellij/in-docker.sh ./gradlew buildPlugin          # the JetBrains plugin
```

The terminal program cannot be had this way: what Docker builds stays inside the container, and is a
Linux program in any case. On such a machine it has to come from a release, and may still be blocked
when it runs; see [If something is blocked](#if-something-is-blocked).

## After installing

- **Progress** lives in one file that every platform shares: `%APPDATA%\touch-grass\state.json` on
  Windows, `~/Library/Application Support/touch-grass/state.json` on macOS,
  `~/.local/state/touch-grass/state.json` on Linux (under `$XDG_STATE_HOME` if that is set).
  `TOUCHGRASS_STATE` moves it for everything except the Herdr panel. Installing or updating never
  touches it.
- **To update**, run the same steps again; each replaces what is there. What updates by itself:

  | Platform | How it updates |
  |---|---|
  | Terminal | Run the install script again. It always fetches the latest release |
  | VS Code and forks | By itself if it was installed from the Marketplace or Open VSX; a `.vsix` installed by hand is replaced by installing the newer one |
  | JetBrains IDEs | By itself if the update feed above was added as a plugin repository; otherwise install the newer zip |
  | Herdr | `git pull`, then `sh shells/herdr/install.sh` again |
  | Claude Code | `claude plugin marketplace update touch-grass`, then `claude plugin update touch-grass@touch-grass`; or turn on auto-update for the marketplace in `/plugin` |

  Versions follow semantic versioning: a change in the last number is a fix, in the middle one a
  new feature, in the first one something that may need a step from the person. Read the release
  notes before moving across a first-number change.
- **To remove**: delete the `touchgrass` program; `code --uninstall-extension touch-grass.touch-grass`;
  remove the plugin in the JetBrains plugin settings; `sh shells/herdr/install.sh --remove`;
  `claude plugin uninstall touch-grass@touch-grass` and `claude plugin marketplace remove touch-grass`.
  Three things are left behind that only the person should decide on, so ask about each: the folder
  `-AddToPath` put on the PATH, the `statusLine` entry in `~/.claude/settings.json` (it stops working
  once the plugin is gone), and the progress folder, which is their level, streak and stamps.

## If something is blocked

- **"would not run" after installing the terminal program on Windows.** The program is not signed,
  and a managed machine may block programs it has not seen before (an attack surface reduction rule
  in Microsoft Defender, for example). That is the machine owner's policy. Do not disable, exclude or
  bypass it; tell the person, and offer the VS Code extension or the JetBrains plugin, which are not
  programs of their own and are not affected.
- **macOS says the program cannot be opened.** Files fetched with `gh` or `curl` are not
  quarantined, so this usually means it was downloaded with a browser. Install it with
  `scripts/install.sh` instead; removing the quarantine flag by hand is the person's call, not yours.
- **A download says 404.** There is no release yet, or none with that version, or no build for
  this kind of machine: look at the releases page, and build from source if need be.
- **`touchgrass: command not found`** right after installing. The folder is not on the PATH, or the
  terminal was open before it was added. Open a new terminal, or run it by its full path.
- **The meadow is blank in VS Code or a JetBrains IDE.** It falls back to software drawing when the
  GPU is not available; set the renderer to `software` in the settings to force that, and report
  what the status line or notification says.
