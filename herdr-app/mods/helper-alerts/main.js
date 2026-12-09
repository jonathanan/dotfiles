// macOS notifications when a sub-agent (a terminal started with `hc run` by another agent) is
// blocked. desktop-notifications skips sub-agents, and a parent that waits on one usually
// reports nothing of its own. Draws nothing: it lives in a 0px layout block.

import { View, div } from "gpui-kit";
import { agents, terminals, window, exec, checking } from "herdr";

const GROUP = "herdr-helper-";
const SEND_FOR = 10000;

const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

export default class HelperAlerts extends View {
  init(_props, cx) {
    this.known = null;
    this.queue = Promise.resolve();
    this.tools = null;
    cx.timer.every(2000, () => this.check());
  }

  check() {
    if (checking() || window()?.platform !== "macos") return;
    let all;
    try {
      all = terminals() ?? [];
    } catch {
      return;
    }
    const parents = new Map((agents() ?? []).map((a) => [a.address, a]));
    const next = new Map();
    const post = [];
    const clear = [];
    for (const t of all) {
      if (!t?.parent || t.state !== "live") continue;
      const blocked = t.status === "blocked";
      next.set(t.address, blocked);
      if (!this.known) continue;
      const was = this.known.get(t.address) ?? false;
      if (blocked && !was) post.push(this.message(t, parents.get(t.parent)));
      if (!blocked && was) clear.push(t.address);
    }
    for (const [address, was] of this.known ?? []) if (was && !next.has(address)) clear.push(address);
    this.known = next;
    if (post.length || clear.length) {
      this.queue = this.queue
        .then(() => this.deliver(post, clear))
        .catch((e) => console.log(`helper-alerts: ${e}`));
    }
  }

  message(t, parent) {
    const name = t.name || t.program?.name || "A sub-agent";
    const owner = parent?.program?.name || parent?.tab_name || "its parent";
    const where = [parent?.space_name, parent?.tab_name].map((s) => (s ?? "").trim()).filter(Boolean);
    return {
      address: t.address,
      title: `${name} needs you`,
      subtitle: [...new Set(where)].join(" / "),
      body: `Sub-agent of ${owner}`,
    };
  }

  async findTools() {
    if (this.tools) return this.tools;
    const which = async (cmd) => {
      const r = await exec("/bin/sh", ["-c", `command -v ${cmd}`]).catch(() => null);
      return r?.code === 0 ? r.stdout.trim() : null;
    };
    this.tools = { notifier: await which("terminal-notifier"), app: await which("herdr-app") };
    return this.tools;
  }

  async deliver(post, clear) {
    const { notifier, app } = await this.findTools();
    for (const n of post) {
      if (notifier) {
        const args = ["-title", n.title, "-message", n.body, "-group", GROUP + n.address, "-activate", "dev.herdr.app"];
        if (n.subtitle) args.push("-subtitle", n.subtitle);
        if (app) args.push("-execute", `${quote(app)} do agent.focus ${quote(JSON.stringify({ terminal: n.address }))}`);
        const r = await exec(notifier, args, { timeout: SEND_FOR }).catch(() => null);
        if (r?.code === 0) continue;
      }
      // osascript notifications open Script Editor on click and never clear: a fallback only.
      const script = "on run argv\ndisplay notification (item 3 of argv) with title (item 1 of argv) subtitle (item 2 of argv)\nend run";
      await exec("osascript", ["-e", script, n.title, n.subtitle, n.body], { timeout: SEND_FOR }).catch(() => null);
    }
    if (notifier) {
      for (const address of clear) await exec(notifier, ["-remove", GROUP + address], { timeout: SEND_FOR }).catch(() => null);
    }
  }

  render() {
    this.check();
    return div().id("helper-alerts").size_full();
  }
}
