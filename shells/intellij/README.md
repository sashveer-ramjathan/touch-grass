# Touch Grass for JetBrains IDEs

A meadow in your IDE. Move the pointer through the grass and it bends; hold the button to press it
flat. Each region has an animal that comes closer the gentler you are. It is the same meadow the VS
Code extension shows (the page in `web/`, unchanged), in a tool window.

- The **Touch Grass** tool window (bottom edge; move it like any other) shows the meadow.
- The status bar shows your level and streak, for example `Lv 3 · 4 days`; clicking it opens the
  meadow. Right-click the status bar to hide it.
- **Settings | Tools | Touch Grass** has the settings.

It needs only the IntelliJ Platform and its embedded browser (JCEF), so it installs in IntelliJ IDEA,
PyCharm, WebStorm, Rider and the rest, from 2025.3.1 on. The meadow is drawn by that browser. Since
2026.2 the browser is a bundled plugin of its own ("Web Browser (JCEF)"), which has to be enabled; in
an IDE started on a runtime without a browser, the tool window says so instead.

Keys, when the meadow has focus: `1` hand, `2` shears, `3` watering can (from level 2), `R` next
region, `W` weather, `T` time of day, `D` turn the wind, `G` the field guide, `M` sound (off until you
turn it on).

## Settings

| Setting | What it does |
| --- | --- |
| Frame rate | Frames a second, 0 to 240 (default 60). 30 is easiest on the battery; 0 is as fast as the display. |
| Renderer | `auto` uses the GPU when there is one; `software` always draws on the CPU with fewer blades. |
| Region | Region to open, by its short name (`highveld`, `iceland`). Empty reopens the last one. |
| City | The city whose real weather **Live weather** shows. You can also type it in the meadow. |
| Show the performance readout | Shows renderer, frame rate and blade count. Off by default. |

Applying the settings changes the open meadows straight away.

## What it reads and writes

- **Progress** is kept in the file the terminal app and the VS Code extension use, so all of them
  show the same level and streak: `%APPDATA%\touch-grass\state.json` on Windows,
  `~/Library/Application Support/touch-grass/state.json` on macOS,
  `~/.local/state/touch-grass/state.json` on Linux (or under `$XDG_STATE_HOME`). `TOUCHGRASS_STATE`
  overrides it. The file is replaced in one step (`state.json.tmp`, then a rename). If another host
  saved since the IDE last looked, the meadow folds that in before anything is written. A file that
  is not progress is moved to `state.json.unreadable`, never overwritten.
- **`claude-limit`**, next to that file, is read (never written): the Claude Code plugin notes there
  when a usage limit was reached, and a break taken in the meadow meanwhile earns a bonus.
- **Settings** are kept by the IDE (`touch-grass.xml` in its options folder), and so is the last
  level and streak, for the status bar to show before the meadow is opened.
- **The view you last chose** (region, weather, time, tool, city) is kept in the embedded browser's
  local storage for the plugin's own made-up address, `https://touch-grass.local`.
- **A recap card** you ask the meadow to save is written where you choose in the save dialog, and
  only if it is a PNG picture.

The plugin itself makes no network requests. The page is served to the embedded browser out of the
plugin's own files under that made-up address; nothing listens on a port and the name is never
looked up. The page may reach three hosts and no others, and only when you ask: with **Live
weather**, what you type in the city box goes to [Open-Meteo](https://open-meteo.com) to suggest
places, and the place you pick is looked up every quarter of an hour while the meadow is in view;
**Find me** makes one request to [GeoJS](https://www.geojs.io), which sees your IP address as any
site you visit does. Weather data by Open-Meteo.com.

## Build

The plugin ships a copy of `web/`, made at build time, so the WebAssembly core has to be built first.

```sh
scripts/build-web.sh          # from the repo root: the WebAssembly core into web/pkg
cd shells/intellij
./gradlew test buildPlugin    # build/distributions/touch-grass-<version>.zip
./gradlew verifyPluginStructure
./gradlew verifyPlugin        # optional: downloads a second IDE to check against
```

The first run downloads the IDE the plugin is compiled against (more than a gigabyte). It needs
JDK 21.

On a machine where freshly built programs may not run, do it all in Docker; `in-docker.sh` runs a
command in a Gradle container with the repo mounted and Gradle's downloads kept in named volumes
(`touch-grass-gradle`, `touch-grass-intellij-platform`):

```sh
scripts/in-docker.sh scripts/build-web.sh
shells/intellij/in-docker.sh ./gradlew test buildPlugin verifyPluginStructure
```

## Install

In the IDE: **Settings | Plugins**, the gear icon, **Install Plugin from Disk...**, and choose
`shells/intellij/build/distributions/touch-grass-<version>.zip`. Then open **View | Tool Windows |
Touch Grass**.

## What is tested, and what is not

Tested by `./gradlew test`, with no IDE running: where the state file is on each kind of machine;
what counts as progress; loading, saving, the unreadable file moved aside; when to merge, write or
skip; the Claude limit note; the status bar text; the messages to and from the page and the host's
answers to them, against a real folder; which addresses are served, with which content type, and
which are refused; the page with its policy and bridge added (against the real `web/index.html`);
and that progress full of quotes, `</script>` and line separators stays harmless on its way into the
page. `verifyPluginStructure` checks the packaged plugin's descriptor and layout, and `verifyPlugin`
runs JetBrains' plugin verifier on it against the oldest IDE it claims to support and the newest: it
finds classes and methods that no longer exist, dependencies the IDE does not have, and a descriptor
the Marketplace would refuse.

The verifier does not know which plugin can see which classes. Version 1.0.1 failed in 2026.2 with
`NoClassDefFoundError` because it did not ask for the embedded browser, by then a plugin of its own,
and the verifier passes a build with that mistake. A unit test (`DescriptorTest`) now checks that
`plugin.xml` asks for it, which guards that one line and nothing like it.

Tried by hand, with version 1.0.2 in IntelliJ IDEA 2026.2 on Windows: the tool window opens, the
meadow draws and answers the pointer, the controls along the bottom work, and the status bar shows
the level and streak from the shared progress file.

Not covered by any automatic test, because it needs a running IDE (a test for that is planned):
everything on the browser's side. That is: that JCEF serves the page from the plugin's resources and the meadow
draws; that the bridge reaches Kotlin and messages reach the page; that local storage keeps the view
between restarts; GPU drawing inside JCEF (the page falls back to software drawing if WebGL is not
there); that the meadow stops drawing while the tool window is hidden; keyboard focus and the keys
above; and how the tool window, status bar widget, settings page and icons look. Beyond what
the paragraph above lists, treat those as written with care but not proven one by one.
