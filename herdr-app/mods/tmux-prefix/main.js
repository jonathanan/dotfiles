import { View, div } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { closeOverlay, focused, hc, nextCommand, panes, props, run, theme } from "herdr";

// Edit BINDINGS to make it yours. Only repeatable actions start a timer: the
// first key after Ctrl+Space can take as long as you like.
const REPEAT_MS = 500;
const ROW_H = 20;
const LIST_H = 340;
const VISIBLE = Math.floor(LIST_H / ROW_H);

// Bindings that share a `row` show as one line in the compact view.
const b = (key, label, command, args = {}, repeat = false, row, rowKey) =>
  ({ key, label, command, args, repeat, row, rowKey });
const dirs = (keys, verb, command, row, rowKey) =>
  ["left", "down", "up", "right"].map((direction, i) =>
    b(keys[i], `${verb} ${direction}`, command, { direction }, true, row, rowKey));

const GROUPS = [
  ["Tabs", [
    b("c", "New tab", "tab.new"),
    b(",", "Rename tab", "tab.rename"),
    b("&", "Close tab", "tab.close"),
    b("n", "Next tab", "tab.next", {}, false, "Next / previous tab"),
    b("p", "Previous tab", "tab.prev", {}, false, "Next / previous tab"),
    b("<", "Move tab left", "tab.move", { by: -1 }, true, "Move tab left / right"),
    b(">", "Move tab right", "tab.move", { by: 1 }, true, "Move tab left / right"),
    ...Array.from({ length: 10 }, (_, i) =>
      b(String(i), `Tab ${i === 0 ? 10 : i}`, "tab.select", { index: i === 0 ? 10 : i }, false, "Tab 1–10", "0–9")),
  ]],
  ["Spaces", [
    b("C", "New space", "space.new"),
    b("$", "Rename space", "space.rename"),
    b("X", "Close space", "space.close"),
    b("(", "Previous space", "space.prev", {}, true, "Previous / next space"),
    b(")", "Next space", "space.next", {}, true, "Previous / next space"),
    b("s", "Go to tab or space", "mod.open", { name: "picker" }, false, "Go to tab or space"),
    b("w", "Go to tab or space", "mod.open", { name: "picker" }, false, "Go to tab or space"),
    b("B", "Brazil worktrees", "mod.open", { name: "brazil-worktrees" }),
    b("i", "Inbox", openInbox),
  ]],
  ["Panes", [
    b("%", "Split right", "pane.split", { direction: "right" }),
    b('"', "Split down", "pane.split", { direction: "down" }),
    b("x", "Close pane", "pane.close"),
    b("z", "Zoom pane", "pane.zoom"),
    ...dirs("hjkl", "Focus", "pane.go", "Focus pane", "h j k l ←↓↑→"),
    ...dirs(["left", "down", "up", "right"], "Focus", "pane.go", "Focus pane", "h j k l ←↓↑→"),
    ...dirs("HJKL", "Resize", "pane.resize", "Resize pane"),
    b("{", "Swap pane left", "pane.swap", { direction: "left" }, false, "Swap pane left / right"),
    b("}", "Swap pane right", "pane.swap", { direction: "right" }, false, "Swap pane left / right"),
  ]],
  ["Other", [
    b("a", "Next agent", "agent.next", {}, true, "Next / previous agent"),
    b("A", "Previous agent", "agent.prev", {}, true, "Next / previous agent"),
    b("b", "Toggle sidebar", "layout.toggle", { id: "sidebar" }),
    b(":", "Command palette", "app.palette"),
    b("/", "Search terminal", "terminal.search"),
    b("space", "Next layout", "layout.switch"),
    b("d", "Minimize window", "window.minimize"),
  ]],
];
// Focus the tab's inbox pane, or open one to the right, as /inbox does.
function openInbox() {
  const tab = focused()?.tab;
  const inbox = panes().find((p) => p.tab === tab && p.mod === "inbox");
  if (inbox) run("pane.focus", { pane: inbox.pane });
  else run("pane.split", { direction: "right", mod: "inbox" });
}

const BINDINGS = GROUPS.flatMap(([, rows]) => rows);
const ARROWS = { left: "←", down: "↓", up: "↑", right: "→" };
const COLUMNS = [["Tabs", "Spaces"], ["Panes", "Other"]];

function compact(rows) {
  const merged = new Map();
  for (const r of rows) {
    const label = r.row ?? r.label;
    const line = merged.get(label) ?? { key: r.rowKey, keys: [], label, repeat: r.repeat };
    line.keys.push(ARROWS[r.key] ?? r.key);
    merged.set(label, line);
  }
  return [...merged.values()].map((l) => ({ key: l.key ?? [...new Set(l.keys)].join(" "), label: l.label, repeat: l.repeat }));
}

function column(groups, all) {
  return groups.flatMap((name, i) => {
    const rows = GROUPS.find(([g]) => g === name)[1];
    const lines = all ? rows.map((r) => ({ key: ARROWS[r.key] ?? r.key, label: r.label, repeat: r.repeat })) : compact(rows);
    return [...(i ? [null] : []), { header: name }, ...lines];
  });
}

function forwardKey(e, key) {
  if (["enter", "tab", "backspace", "left", "right", "up", "down", "space"].includes(e.key)) return e.key;
  if (key === " ") return "space";
  if (/^[A-Z]$/.test(key)) return `shift+${key.toLowerCase()}`;
  if (key.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789`\\[],=-.';/".includes(key)) return key === "\\" ? "backslash" : key;
  return null;
}

export default class TmuxPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.scroll = ScrollHandle.new();
    this.lineCount = 0;
    this.repeat = false;
    this.generation = 0;
    this.all = false;
    // The mod-specific key binding beats the global opener while we're open.
    cx.spawn(async (cx) => {
      for (;;) {
        await nextCommand();
        this.sendPrefix(cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    this.generation++;
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, key]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`tmux-prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  sendPrefix(cx) {
    this.send("ctrl+space", cx);
  }

  // Half a page per press, like Ctrl+D and Ctrl+U in vim and tmux copy mode.
  scrollBy(down) {
    const half = Math.floor(VISIBLE / 2);
    const first = Math.round(this.scroll.offset().y / ROW_H);
    if (down) this.scroll.scroll_to_item(Math.min(this.lineCount - 1, first + VISIBLE - 1 + half));
    else this.scroll.scroll_to_item(Math.max(0, first - half));
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    if (e.key === "escape") return this.dismiss();
    if (m.control && e.key === "space") return this.sendPrefix(cx);
    if ((m.control && e.key === "d") || e.key === "pagedown") return this.scrollBy(true);
    if ((m.control && e.key === "u") || e.key === "pageup") return this.scrollBy(false);
    const plain = !m.control && !m.alt && !m.platform;
    const typed = plain ? (e.key_char ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key)) : e.key;
    const key = typed === " " ? "space" : typed;
    if (plain && key === "?") {
      this.all = !this.all;
      this.repeat = false;
      this.generation++;
      this.scroll.scroll_to_item(0);
      cx.notify();
      return;
    }
    const binding = plain && BINDINGS.find((r) => r.key === key);
    if (!binding) {
      const forwarded = this.repeat && plain && forwardKey(e, typed);
      if (forwarded) return this.send(forwarded, cx);
      return this.dismiss();
    }
    if (!binding.repeat) this.dismiss();
    if (typeof binding.command === "function") binding.command();
    else run(binding.command, binding.args);
    if (binding.repeat) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const t = theme();
    const [left, right] = COLUMNS.map((groups) => column(groups, this.all));
    this.lineCount = Math.max(left.length, right.length);
    const cell = (line) => {
      const c = h_flex().flex_1().min_w(0).items_center().gap(10);
      if (!line) return c;
      if (line.header) return c.child(div().font_semibold().text_color(t.muted).child(line.header));
      return c.child(div().w(96).flex_none().text_color(t.accent).child(line.key))
        .child(div().flex_1().min_w(0).truncate().child(line.label))
        .child(div().text_color(t.dim).child(line.repeat ? "repeat" : ""));
    };
    const lines = Array.from({ length: this.lineCount }, (_, i) =>
      h_flex().h(ROW_H).flex_none().gap(20).child(cell(left[i])).child(cell(right[i])));
    return v_flex().id("tmux-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .p(14).gap(8).bg(t.popover).text_color(t.foreground).text_size(12)
      .child(h_flex().justify_between().child(div().font_semibold().child(this.repeat ? `Repeat · ${REPEAT_MS} ms` : "Ctrl+Space · waiting for a key"))
        .child(div().text_color(t.muted).child("Esc cancel · ^Space send prefix")))
      .child(v_flex().id("tmux-prefix-list").h(LIST_H).min_h(0).overflow_y_scrollbar().track_scroll(this.scroll).children(lines))
      .child(div().text_color(t.muted).child(this.all ? "? compact view · ^D/^U or PgDn/PgUp scroll" : "? every key on its own line"));
  }
}
