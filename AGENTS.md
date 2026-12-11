# For coding agents

Touch Grass is a small meadow you can brush, cut and water, for the terminal, VS Code, JetBrains
IDEs, Herdr and Claude Code. One Rust simulation core, two renderers (terminal, and a web page on
WebAssembly), and a thin shell per host. [README.md](README.md) has the full picture.

## If you were asked to install it

Follow [INSTALL.md](INSTALL.md). It is written for you: it says how to pick the platform, the exact
commands for each one, how to check the result, and what to ask the person before doing. Do not
improvise an install from the build commands below.

## If you were asked to change it

| Path | What it is |
| --- | --- |
| `crates/grass-core` | The simulation and the saved progress. No I/O, no clock, no rendering. Game rules live here and nowhere else. |
| `crates/grass-tui` | `touchgrass`, the terminal program. |
| `crates/grass-wasm` | The core compiled to WebAssembly for the web page. |
| `web` | The meadow as a page: plain ES modules, type-checked through JSDoc, no bundler. |
| `shells/vscode`, `shells/intellij`, `shells/herdr`, `shells/claude-code` | One host each. A shell shows `web` or runs `touchgrass`; it does not reimplement rules. |
| `scripts` | Build and install scripts, with their tests in `scripts/tests`. |

What to run before saying a change works:

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
scripts/build-web.sh                                   # after touching crates/ or before any shell build
(cd shells/vscode && npm ci && npm run check:web && npm test)
(cd shells/intellij && ./gradlew test buildPlugin verifyPluginStructure)
sh shells/claude-code/tests/run.sh
node shells/herdr/tests/check.mjs
sh scripts/tests/install.sh                            # scripts\tests\install.ps1 on Windows
```

Run the ones for what you touched. On a machine where freshly compiled programs may not run, put
`scripts/in-docker.sh` in front of the cargo commands and `shells/intellij/in-docker.sh` in front
of the Gradle ones; do not try to get around the block.

Things that are easy to get wrong here:

- **Rules belong in the core.** A number a shell needs (a level, a count, a label) comes from the
  core, or is checked against the core's source by a test, as `shells/herdr/tests/check.mjs` does.
- **The progress file is shared by every host and by old versions.** New fields need a default,
  nothing is renamed or removed, and `Progress::merge` must keep what either host earned.
- **A message between the page and a host exists in three places**: `web/host.js`,
  `shells/vscode/src/extension.ts` and `shells/intellij` (`Messages.kt`, `Meadows.kt`). Change them
  together.
- **Never edit a version number.** The release pull request sets it from the pull request titles
  merged since the last release, and `scripts/version.mjs` copies it to every file that carries
  it. `node scripts/version.mjs check` says whether they agree.
- **A pull request title is a conventional commit** (`feat(web): ...`, `fix(core): ...`): it
  becomes the commit on `main`, the changelog line and the version bump.
- **No network by default.** The only requests are live weather (Open-Meteo) and "Find me" (GeoJS),
  both started by the player. Do not add telemetry or another host without being asked.
- **Never launch an editor, an IDE or Herdr from your shell**, and do not run plain `touchgrass`
  there: it is a full-screen program. `touchgrass preview` prints one frame as text.

## Never publish anything personal

This repository is public, and so is everything in its history. Nothing about the person you are
working for goes into a file, a commit, a branch name, a pull request, an issue or a picture: not
their name, e-mail address, employer, city, user name, machine name or the paths on their machine.

- **Commits are made with a GitHub no-reply address.** Before the first commit, check
  `git config user.email` ends in `@users.noreply.github.com`; if not, stop and ask the person to
  set it (GitHub shows theirs under Settings, Emails). Never set it to an address you guessed.
- **Run `node scripts/check-pi.mjs` before every commit and `--range origin/main..HEAD` before every
  push.** CI runs the same check first, on every pull request and on `main`, over the files, the
  commit messages and the names and addresses on the commits; nothing else runs until it passes.
- **Use stand-ins**: `~` or `$HOME` for a home folder, `you@example.com`, and a city nobody here
  lives in (Reykjavik, Wellington) wherever a city is needed, screenshots included.
- **Look at every picture before adding it.** The check cannot read pixels. A screenshot must not
  show a window title, a file path, a user name, a real city or anyone's progress file.
- **If something personal has already been pushed, say so at once and stop.** Deleting it in a new
  commit does not remove it from history; the person has to decide what to do.

In Claude Code the `pi-check` and `contribute` skills in `.claude/skills` walk through this, and a
hook runs the check before a file is written, before `git commit` and `git push`, and before a
`gh` command that posts text. When it stops you, fix what it found; do not route around it.

House style: small files; a comment at the top of each file saying in plain words what it is for;
comments that explain why, not what; tests named as sentences. Commit messages follow Conventional
Commits (`feat(web): ...`, `fix(core): ...`) and carry no "generated by" or co-author trailers.
