# Touch Grass for VS Code

A meadow in your editor. Move the pointer through the grass and it bends; hold the button to press
it flat. Each region has an animal that comes closer the gentler you are.

- **Touch Grass: Open the Meadow** in the command palette opens it as an editor tab.
- The grass icon in the activity bar opens it in the side bar.
- The **Touch Grass** tab in the bottom panel keeps a small meadow next to the terminal.
- The status bar shows your level and streak; clicking it opens the meadow.

Keys, when the meadow has focus: `1` hand, `2` shears, `3` watering can (from level 2), `R` next
region, `W` weather, `T` time of day, `D` turn the wind, `G` the field guide, `M` sound.

**Sound** is off until you turn it on with the button in the bar: wind and rain that follow the
weather, a rustle as you brush, and short tones for the shears, the watering can, the animal and
anything earned. All of it is made in the page; no audio files are loaded. The choice is remembered.

Move slowly through the grass and the **calm** meter fills; filling it is a deep breath, which pays
more than anything else. Thrashing empties it. The **field guide** lists every region (the ones you
have not been to as question marks), how each resident feels about you, and the badges. It also
lists the quests: three that change every day, and five in each region. Every region has a stamp,
earned by the thing that place is known for (a storm on the Highveld, dawn in the Alps, a deep
breath in the Cotswolds); finishing a region's five quests turns its stamp gold.

At the top of the guide is **this week**: a card with the days you were out, what you brushed each
day, the minutes spent in the grass and what you earned. **Copy image** puts it on the clipboard as
a picture to paste into a chat; **Save image** writes it as a PNG file.

Progress is kept in one file that the terminal app shares. Views open at the same time, and the
terminal app, fold each other's progress in when they save, so nothing is overwritten.

## Settings

| Setting | What it does |
| --- | --- |
| `touchGrass.frameRate` | 30, 60 or as fast as the display (0). 30 is easiest on the battery. |
| `touchGrass.renderer` | `auto` uses the GPU when there is one; `software` always draws on the CPU with fewer blades. |
| `touchGrass.region` | Region to open. Empty reopens the last one. |
| `touchGrass.city` | The city whose real weather **Live weather** shows. You can also type it in the meadow. |
| `touchGrass.showStats` | Shows renderer, frame rate and blade count. |
| `touchGrass.statusBar` | Level and streak in the status bar. |

Progress is kept in the same file the terminal app uses, so both show the same level and streak:
`%APPDATA%\touch-grass\state.json` on Windows, `~/Library/Application Support/touch-grass/state.json`
on macOS, `~/.local/state/touch-grass/state.json` on Linux. `TOUCHGRASS_STATE` overrides it.

The meadow draws only while it is visible. It makes no network requests unless you choose **Live
weather**: then what you type in the city box goes to [Open-Meteo](https://open-meteo.com) to suggest
places, and the place you pick is looked up every quarter of an hour while the meadow is in view.
**Find me**, next to the city box, fills the city in from your public IP address: it makes one
request to [GeoJS](https://www.geojs.io), only when you press it. Weather data by Open-Meteo.com.

## Build

```sh
scripts/build-web.sh          # from the repo root: the WebAssembly core into web/pkg
cd shells/vscode
npm ci
npm test
npm run package               # touch-grass.vsix
code --install-extension touch-grass.vsix
```
