// Touch Grass: your level, streak, stamps and badges from the meadow, beside your terminals.
//
// It is a small read-only panel. It shows wherever a layout or another mod puts it (mod.json says
// "none"), or as an overlay from the command palette ("Touch Grass: streak and stamps"). The
// "Open the meadow" button, and the palette's "Touch Grass: open the meadow", split the focused
// pane and run the terminal app (`touchgrass`) in the new one.
//
// It keeps no data of its own. It reads the progress file every Touch Grass app shares
// (state.json) and the note the Claude Code plugin leaves beside it when a usage limit stops
// Claude (claude-limit), and writes nothing. It runs one program, once: `touchgrass version`, to
// say so if the terminal app is not installed.
//
// Platform: the progress file is looked for where the terminal app keeps it by default on
// Windows, macOS and Linux. TOUCHGRASS_STATE and XDG_STATE_HOME are not read here.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, home, readTextFile, run, exec, checking, props, closeOverlay, watchFolder, window as appWindow } from "herdr";
import { parseProgress, readLimit, stateDir, summary } from "./stats.js";

const ICON = (name) => `mods/touch-grass/icons/${name}.svg`;
const REFRESH_MS = 20000;

export default class TouchGrass extends View {
  init(_props, cx) {
    this.dir = stateDir(home(), appWindow()?.platform);
    this.progress = undefined; // undefined: not read yet. null: no progress saved. Otherwise the saved object.
    this.limit = 0;            // when a running Claude limit was reached, in seconds since 1970
    this.missing = false;      // the terminal app is not installed
    this.refresh(cx);
    cx.timer.every(REFRESH_MS, (cx) => { if (appWindow()?.visible !== false) this.refresh(cx); });
    // The file changes when a meadow saves: show that at once, not at the next tick.
    cx.spawn(async (cx) => {
      for (;;) {
        try { await watchFolder(this.dir); } catch { return; }
        await this.read();
        cx.notify();
      }
    });
    if (checking()) return;
    cx.spawn(async (cx) => {
      this.missing = await exec("touchgrass", ["version"], { timeout: 5000 }).then((r) => r.code !== 0, () => true);
      cx.notify();
    });
  }

  refresh(cx) {
    cx.spawn(async (cx) => { await this.read(); cx.notify(); });
  }

  async read() {
    this.progress = parseProgress(await readTextFile(`${this.dir}/state.json`).catch(() => null));
    this.limit = readLimit(await readTextFile(`${this.dir}/claude-limit`).catch(() => null), Date.now() / 1000);
  }

  open() {
    run("pane.split", { direction: "right", argv: ["touchgrass"] });
  }

  tile([id, value, label], t) {
    return v_flex().id(`tg-${id}`).flex_1().min_w(86).px(10).py(8).gap(2).rounded(8).bg(t.surface).border(1).border_color(t.border)
      .child(div().text_size(15).font_semibold().text_color(t.foreground).child(value))
      .child(div().text_size(10.5).text_color(t.dim).child(label));
  }

  render() {
    const t = theme();
    const overlay = props()?.overlay;

    const button = div().id("tg-open").h(24).px(8).flex_none().flex().items_center().gap(5).rounded(6).cursor_pointer()
      .text_size(11.5).bg(t.raised).text_color(t.foreground).hover((s) => s.bg(t.selected))
      .tooltip(this.missing ? "The terminal app (touchgrass) was not found on your PATH" : "Split this pane and open the meadow in it")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); this.open(); })
      .child(svg(ICON("play")).size(11))
      .child("Open the meadow");

    const bar = h_flex().h(36).flex_none().px(8).gap(6).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .child(svg(ICON("grass")).size(14).flex_none().text_color(t.ansi2))
      .child(div().flex_1().min_w(0).truncate().font_semibold().child("Touch Grass"))
      .child(button)
      .when(Boolean(overlay), (el) => el.child(div().id("tg-close").h(24).px(8).flex_none().flex().items_center().rounded(6).cursor_pointer()
        .text_size(11.5).text_color(t.dim).hover((s) => s.bg(t.raised).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => closeOverlay(overlay))
        .child("Close")));

    // Builders may hand back a new element, so keep what each call returns.
    let body = v_flex().id("tg-body").flex_1().min_h(0).p(10).gap(10).overflow_y_scrollbar();

    if (this.limit) {
      const at = new Date(this.limit * 1000);
      const clock = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
      body = body.child(v_flex().px(10).py(8).gap(2).rounded(8).bg(t.raised).border(1).border_color(t.ansi3)
        .child(div().font_semibold().text_color(t.ansi3).child(`Claude reached its limit at ${clock}`))
        .child(div().text_size(11.5).text_color(t.muted).child("A minute in the meadow now is a paid break.")));
    }

    if (this.progress === undefined) {
      body = body.child(div().text_color(t.dim).child("Reading your progress…"));
    } else if (this.progress === null) {
      body = body.child(v_flex().gap(4)
        .child(div().font_semibold().child("No grass touched yet"))
        .child(div().text_color(t.muted).child("Open the meadow and brush the grass: your level, streak and stamps show here.")));
    } else {
      const s = summary(this.progress, Date.now());
      body = body.child(v_flex().gap(6)
        .child(h_flex().items_center().justify_between().gap(8)
          .child(div().text_size(18).font_semibold().child(`Level ${s.level}`))
          .child(div().text_size(12).text_color(s.mood === "today" ? t.ansi2 : s.mood === "due" ? t.ansi3 : t.dim).child(s.streak)))
        .child(div().h(5).w_full().rounded(3).bg(t.raised).child(div().h_full().rounded(3).bg(t.ansi2).w(`${Math.round(s.part * 100)}%`))));
      body = body.child(h_flex().flex_wrap().gap(6).children(s.tiles.map((tile) => this.tile(tile, t))));
      if (s.lines.length) {
        body = body.child(v_flex().gap(3).text_size(11.5).text_color(t.muted).children(s.lines.map((line) => div().child(line))));
      }
    }

    if (this.missing) {
      body = body.child(div().text_size(11.5).text_color(t.dim)
        .child("The terminal app (touchgrass) was not found on your PATH, so the meadow cannot open here yet."));
    }

    const footer = h_flex().h(22).flex_none().px(10).items_center().text_size(10.5).text_color(t.dim).border_t(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().tooltip(`${this.dir}/state.json`).child("Progress is shared with the meadow in VS Code and the terminal"));

    return v_flex().id("tg-root").size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12.5)
      .child(bar)
      .child(body)
      .child(footer);
  }
}
