# Touch Grass for Herdr

In Herdr the meadow is the terminal app, running in a pane like any other program. This mod adds
the two things a terminal program cannot: a small panel with your level, streak, stamps and
badges, and command palette entries that open the meadow.

- **Touch Grass: open the meadow** (command palette, or the panel's button) splits the focused
  pane and runs `touchgrass` in the new one.
- **Touch Grass: streak and stamps** (command palette) opens the panel: level and progress to the
  next, the streak and whether you have been today, blades brushed, deep breaths, stamps, badges,
  regions visited and how many of today's quests are done.
- When the Claude Code plugin has noted that a usage limit stopped Claude, the panel says so: a
  minute in the meadow then is a paid break.

The panel updates when a meadow saves, wherever that meadow is running.

## Install

The terminal app has to be on your `PATH` as `touchgrass` (see the releases, or build it from the
root of this repository). Then:

```sh
sh shells/herdr/install.sh
```

That copies `shells/herdr/touch-grass` to `~/.config/herdr-app/mods/touch-grass` (or under
`HERDR_APP_HOME`) and runs `herdr-app check` on it. Herdr loads a new mod at once.
`sh shells/herdr/install.sh --remove` takes it out again.

The mod's `mod.json` says `"place": "none"`, so it does not dock itself anywhere. To keep the panel
in a layout of your own, add a block for it:

```json
{ "id": "touch-grass", "type": "block", "content": { "mod": "touch-grass" } }
```

To bind a key, add the palette's command to `keys.json`, for example
`"ctrl-alt-g": "mod.open:touch-grass"`.

## What it reads and runs

It reads the progress file every Touch Grass app shares and the Claude Code plugin's limit note
beside it, in the terminal app's default place (`%APPDATA%\touch-grass` on Windows,
`~/Library/Application Support/touch-grass` on macOS, `~/.local/state/touch-grass` on Linux;
`TOUCHGRASS_STATE` and `XDG_STATE_HOME` are not followed). It writes nothing and makes no network
requests. It runs `touchgrass version` once when it starts, to tell you if the terminal app is
missing, and `touchgrass` itself only when you ask for the meadow.

## Check

```sh
herdr-app check shells/herdr/touch-grass
```
