// fx-11: the Editor tab as a live pad instead of a screenshot. Phantom Packet
// selects a comment and rewrites it while Rogue Daemon (you) adds lines
// below; when Rogue Daemon adds a line above Phantom Packet's cursor, that
// cursor moves down with the text, as it does in CoCode.
import { $, esc, reduceMotion } from "./util";

const DOC = [
  "use std::{sync::Arc, time::Duration};",
  "use tokio::sync::{broadcast, Notify};",
  "use tokio::time::{self, Instant, MissedTickBehavior};",
  "use warp::ws::{Message, WebSocket};",
  "",
  "use crate::{auth::AttemptLimiter, ot::transform_index};",
  "",
  "/// How often the server pings each client to keep proxies and load balancers",
  "/// from closing idle connections.",
  "const PING_INTERVAL: Duration = Duration::from_secs(25);",
  "",
  "/// Connections that answer none of this many pings are closed.",
  "const MAX_UNANSWERED_PINGS: u32 = 3;",
  "",
  "/// A pad that several people are editing at once.",
  "pub struct Pad {",
  "    text: String,",
  "    revision: usize,",
  "    notify: Arc<Notify>,",
  "    update: broadcast::Sender<ServerMsg>,",
  "}",
  "",
  "impl Pad {",
  "    pub async fn on_connection(&self, socket: WebSocket) {",
  "        let id = self.next_id();",
  "        let mut ticker = time::interval(PING_INTERVAL);",
  "        ",
  "        loop {",
  "            ticker.tick().await;",
  "        }",
  "    }",
  "}",
];
const COMMENT = 7;
const YOURS = 26;
const TICK = 28;

const KEYWORDS =
  /\b(use|const|pub|struct|impl|fn|let|mut|async|await|self|crate|for|in|if|match|return|Self|loop|while)\b/y;

type Cursor = {
  name: string;
  hue: number;
  line: number;
  col: number;
  sel: [number, number] | null;
};

const live = $("[data-pad-live]");
const stage = live ? $(".pl-stage", live) : null;
const code = live ? $("[data-pl-code]", live) : null;
const img = $<HTMLImageElement>("[data-shot-img]");
const body = $("#shot");
const follow = live ? $("[data-pl-follow]", live) : null;

/** Per-character token classes for one line of Rust. */
function classes(line: string): string[] {
  const out = new Array<string>(line.length).fill("");
  if (/^\s*\/\//.test(line)) return out.fill("t-c");
  let i = 0;
  const mark = (n: number, cls: string) => {
    for (let k = i; k < i + n; k++) out[k] = cls;
    i += n;
  };
  while (i < line.length) {
    const rest = line.slice(i);
    let m: RegExpMatchArray | null;
    KEYWORDS.lastIndex = 0;
    if ((m = rest.match(/^"[^"]*"?/))) mark(m[0].length, "t-s");
    else if ((m = rest.match(/^\/\/.*/))) mark(m[0].length, "t-c");
    else if (
      /[A-Za-z_]/.test(line[i - 1] || "") === false &&
      (m = rest.match(KEYWORDS))
    )
      mark(m[0].length, "t-k");
    else if ((m = rest.match(/^[A-Z][A-Za-z0-9_]*/))) mark(m[0].length, "t-t");
    else if ((m = rest.match(/^[a-z_][A-Za-z0-9_]*!/)))
      mark(m[0].length, "t-t");
    else if ((m = rest.match(/^\d+/))) mark(m[0].length, "t-n");
    else if ((m = rest.match(/^[{}()[\];:,.<>=&!|]+/)))
      mark(m[0].length, "t-p");
    else if ((m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/))) mark(m[0].length, "");
    else mark(1, "");
  }
  return out;
}

if (live && stage && code && body) {
  let lines = [...DOC];
  let cursors: Cursor[] = [];
  const pp = () => cursors[0];
  const rd = () => cursors[1];

  const reset = () => {
    lines = [...DOC];
    cursors = [
      { name: "Phantom Packet", hue: 24, line: COMMENT, col: 4, sel: null },
      { name: "Rogue Daemon", hue: 140, line: YOURS, col: 8, sel: null },
    ];
    if (follow) {
      follow.textContent = "Follow";
      follow.classList.remove("on");
    }
  };

  const render = () => {
    let html = "";
    lines.forEach((line, n) => {
      const cls = classes(line);
      const here = cursors.filter((c) => c.line === n);
      let row = "";
      let open = "";
      const close = () => {
        if (open) row += "</span>";
        open = "";
      };
      for (let i = 0; i <= line.length; i++) {
        for (const c of here) {
          if (c.col !== i) continue;
          close();
          row += `<span class="caret" style="--hue:${c.hue}"><span class="caret-tag">${c.name}</span></span>`;
        }
        if (i === line.length) break;
        const sel = here.find((c) => c.sel && i >= c.sel[0] && i < c.sel[1]);
        const key = `${cls[i]}|${sel ? sel.hue : ""}`;
        if (key !== open) {
          close();
          const style = sel ? ` style="--h:${sel.hue}"` : "";
          row += `<span class="${cls[i]}${sel ? " sel" : ""}"${style}>`;
          open = key;
        }
        row += esc(line[i]);
      }
      close();
      html += `<span class="pl-line${here.length ? " active" : ""}">${row}</span>`;
    });
    code.innerHTML = html;
  };

  // Editing. Single-line edits shift other cursors on that line; new lines
  // shift cursors below them down.
  const insert = (c: Cursor, text: string) => {
    const line = lines[c.line];
    lines[c.line] = line.slice(0, c.col) + text + line.slice(c.col);
    for (const o of cursors) {
      if (o !== c && o.line === c.line && o.col >= c.col) o.col += text.length;
    }
    c.col += text.length;
  };
  const newline = (c: Cursor, indent: string) => {
    const line = lines[c.line];
    lines.splice(c.line, 1, line.slice(0, c.col), indent + line.slice(c.col));
    for (const o of cursors) if (o !== c && o.line > c.line) o.line++;
    c.line++;
    c.col = indent.length;
  };
  const deleteSelection = (c: Cursor) => {
    if (!c.sel) return;
    const [a, b] = c.sel;
    const line = lines[c.line];
    lines[c.line] = line.slice(0, a) + line.slice(b);
    c.col = a;
    c.sel = null;
  };

  // A small script runner that waits while the pad is offscreen or hidden.
  let visible = false;
  const shown = () => visible && !document.hidden && !live.hidden;
  const sleep = async (ms: number) => {
    await new Promise((r) => setTimeout(r, ms));
    while (!shown()) await new Promise((r) => setTimeout(r, 250));
  };
  const type = async (c: Cursor, text: string, pace = 70) => {
    for (const ch of text) {
      insert(c, ch);
      render();
      await sleep(
        Math.random() < 0.08 ? pace * 5 : pace * (0.6 + Math.random() * 0.8),
      );
    }
  };

  const script = async () => {
    for (;;) {
      reset();
      render();
      await sleep(1200);
      // Phantom Packet selects the end of the comment while you start typing.
      const select = (async () => {
        const c = pp();
        const line = lines[c.line];
        const from = line.indexOf("pings");
        c.col = from;
        render();
        await sleep(500);
        for (let i = from; i <= line.length; i += 2) {
          c.sel = [from, Math.min(i, line.length)];
          c.col = Math.min(i, line.length);
          render();
          await sleep(28);
        }
        await sleep(700);
        deleteSelection(c);
        render();
        await sleep(300);
        await type(c, "checks in on each client, to stop proxies", 60);
      })();
      const you = (async () => {
        await sleep(900);
        await type(rd(), 'info!("client {id} joined");', 75);
      })();
      await Promise.all([select, you]);
      await sleep(700);
      // Phantom Packet moves into the loop. You add a line above them, and
      // their cursor moves down with the text.
      const c = pp();
      c.line = TICK;
      c.col = lines[TICK].length;
      render();
      await sleep(700);
      rd().col = lines[rd().line].length;
      newline(rd(), "        ");
      render();
      await sleep(400);
      await Promise.all([
        type(rd(), "self.notify.notify_waiters();", 75),
        (async () => {
          await sleep(600);
          newline(c, "            ");
          render();
          await sleep(300);
          await type(c, "self.ping(id).await?;", 85);
        })(),
      ]);
      if (follow) {
        follow.textContent = "Following";
        follow.classList.add("on");
      }
      await sleep(3600);
    }
  };

  const fit = () =>
    stage.style.setProperty("--pl-scale", String(body.clientWidth / 1200));
  new ResizeObserver(fit).observe(body);
  fit();

  // Shown in place of the Editor screenshot. main.js swaps them on tab change.
  const editorTab = $('[data-shot="editor-dark"]');
  if (editorTab?.getAttribute("aria-selected") === "true") {
    live.hidden = false;
    if (img) img.hidden = true;
  }
  live.dataset.ready = "1";

  reset();
  render();
  if (!reduceMotion) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    }).observe(live);
    script();
  } else {
    // One still frame with both people mid-edit.
    pp().sel = [lines[COMMENT].indexOf("pings"), lines[COMMENT].length];
    pp().col = lines[COMMENT].length;
    insert(rd(), 'info!("client {id} joined");');
    render();
  }
}
