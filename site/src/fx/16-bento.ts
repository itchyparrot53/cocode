// fx-16: one small ASCII picture per feature tile. Each plays once when it
// scrolls into view, then holds its final frame.
import { cursor, runArts, span, tag } from "./util";

const NULL = 200;
const ROGUE = 14;
const typed = (ms: number, from: number, per: number, n: number) =>
  Math.max(0, Math.min(n, Math.floor((ms - from) / per)));

const LOCK_SHACKLE = ["   ╭──────╮   ", "   │ ╭──╮ │   ", "   │ │  │ │   "];
const LOCK_BODY = [
  " │    ▄▄    │ ",
  " │    ██    │ ",
  " │    ▀▀    │ ",
  " ╰──────────╯ ",
];

const LANGS: [string, string][] = [
  ["pad.rs", "rust"],
  ["pad.ts", "typescript"],
  ["pad.py", "python"],
  ["pad.go", "go"],
  ["pad.ex", "elixir"],
  ["pad.swift", "swift"],
  ["pad.sql", "sql"],
  ["pad.zig", "zig"],
  ["pad.kt", "kotlin"],
  ["pad.hs", "haskell"],
];

const OPS = [
  `GET /api/health      ${span("c-li", "200")}  1ms`,
  `retention: 0 pads due`,
  `image linux/arm64    ${span("c-li", "✓")}`,
  `headers: CSP, HSTS   ${span("c-li", "✓")}`,
  `GET /api/health      ${span("c-li", "200")}  2ms`,
  `SIGTERM → saved 12 pads ${span("c-li", "✓")}`,
  `restarted in 0.4s`,
];

runArts({
  realtime: {
    end: 3400,
    frame(t) {
      const a = "let rev = pad.revision();";
      const b = "pad.broadcast(rev).await;";
      const na = typed(t, 400, 85, a.length);
      const nb = typed(t, 1300, 80, b.length);
      return [
        `${span("t-k", "async fn")} sync(pad: &${span("t-t", "Pad")}) {`,
        `    ${a.slice(0, na)}${cursor(NULL)}${tag("Null Pointer", NULL)}`,
        `    ${b.slice(0, nb)}${cursor(ROGUE)}${tag("Rogue Daemon", ROGUE)}`,
        "}",
      ].join("\n");
    },
  },

  lock: {
    end: 3200,
    frame(t) {
      const locked = t > 3000;
      const dots = typed(t, 1200, 220, 6);
      const lime = (s: string) => span("c-li", s);
      const shackle = locked
        ? ["", ...LOCK_SHACKLE.map(lime)]
        : [
            ...LOCK_SHACKLE.map((s) => span("c-mu", s)),
            span("c-mu", "        │ │   "),
          ];
      const top = locked ? " ╭─┴─┴──┴─┴─╮ " : " ╭──────┴─┴─╮ ";
      const body = LOCK_BODY.map((s, i) =>
        /[▄█▀]/.test(s)
          ? s.replace(/[▄█▀]+/, (m) => (locked ? lime(m) : m))
          : s,
      );
      const field = locked
        ? `[ ${span("c-li", "locked ✓")}   ]`
        : `[ ${span("c-fg", "•".repeat(dots))}${dots < 6 && t > 1000 ? cursor(82) : ""}${" ".repeat(10 - dots)}]`;
      return [
        ...shackle,
        top,
        ...body,
        "",
        ` password ${field}`,
        ` ${span("c-mu", "argon2id · rate-limited")}`,
      ].join("\n");
    },
  },

  heal: {
    end: 4500,
    frame(t) {
      const W = 18;
      let wire: string;
      let status: string;
      if (t < 2200) {
        const p = Math.floor((t / 120) % W);
        wire = "─".repeat(p) + span("c-li", "•") + "─".repeat(W - 1 - p);
        status = span("c-mu", "connected");
      } else if (t < 3400) {
        wire = "─".repeat(7) + span("c-hue", " ╳ ", ROGUE) + "─".repeat(W - 10);
        status = span("c-hue", "reconnecting…", ROGUE);
      } else if (t < 4400) {
        wire = span("c-li", "─".repeat(W));
        status = `snapshot ${span("c-fg", "rev 1042")}`;
      } else {
        wire = span("c-li", "─".repeat(W));
        status = `${span("c-li", "✓")} back in sync, nothing lost`;
      }
      return [
        `you ${span("c-fg", "●")}${wire}${span("c-fg", "●")} server`,
        "",
        status,
      ].join("\n");
    },
  },

  languages: {
    end: 3300,
    frame(ms) {
      const i = Math.floor(ms / 1100);
      const row = (k: number, on: boolean) => {
        const [file, lang] = LANGS[(i + k) % LANGS.length];
        const text = `${file.padEnd(11)}${lang}`;
        return on ? `${span("c-li", "▸")} ${span("c-fg", text)}` : `  ${text}`;
      };
      return [
        row(0, false),
        row(1, true),
        row(2, false),
        "",
        span("c-mu", "+ 70 more, picked as you paste"),
      ].join("\n");
    },
  },

  follow: {
    end: 520 * 9,
    frame(ms) {
      const LINES = [
        "fn main() {",
        "    let pad = open();",
        "    pad.share();",
        "}",
      ];
      const PATH: [number, number][] = [
        [0, 3],
        [0, 8],
        [1, 8],
        [1, 14],
        [1, 21],
        [2, 8],
        [2, 15],
        [3, 1],
        [2, 4],
        [1, 4],
      ];
      const step = Math.floor(ms / 520);
      const lead = PATH[step % PATH.length];
      const trail = PATH[(step - 1 + PATH.length) % PATH.length];
      const rows = LINES.map((line, n) => {
        const marks: [number, number][] = [];
        if (lead[0] === n) marks.push([lead[1], NULL]);
        if (trail[0] === n) marks.push([trail[1], ROGUE]);
        marks.sort((x, y) => y[0] - x[0]);
        const out = line;
        const parts: string[] = [];
        let end = out.length;
        for (const [col, h] of marks) {
          const c = Math.min(col, out.length);
          parts.unshift(out.slice(c, end));
          parts.unshift(cursor(h));
          end = c;
        }
        parts.unshift(out.slice(0, end));
        return parts.join("");
      });
      return [
        ...rows,
        "",
        `${span("c-hue", "●", ROGUE)} following ${span("c-hue", "Null Pointer", NULL)}`,
      ].join("\n");
    },
  },

  themes: {
    end: 2900,
    frame(t) {
      const W = 24;
      const toLight = t < 3000;
      const p = Math.max(0, Math.min(W, Math.floor(((t % 3000) - 600) / 60)));
      const fill = (n: number) => {
        const lit = toLight ? n < p : n >= p;
        return lit ? "▓" : "░";
      };
      const bar = (shade: number) =>
        Array.from({ length: W }, (_, n) =>
          fill(n) === "▓" ? span(shade ? "c-fg" : "c-mu", "▓") : "░",
        ).join("");
      const light = toLight ? p > W / 2 : p < W / 2;
      return [
        `${span(light ? "chip" : "chip on", "dark")} ${span(light ? "chip on" : "chip", "light")}`,
        "",
        bar(0),
        bar(1),
        bar(0),
        "",
        `${span("c-li", "✓")} phone menu`,
      ].join("\n");
    },
  },

  ops: {
    end: 900 * 6,
    frame(ms) {
      const n = Math.floor(ms / 900);
      const rows: string[] = [];
      for (let k = Math.max(0, n - 4); k <= n; k++)
        rows.push(OPS[k % OPS.length]);
      while (rows.length < 5) rows.unshift("");
      return rows
        .map((r, i) =>
          i === rows.length - 1
            ? `${span("c-li", "›")} ${r}`
            : `  ${span("c-mu", r)}`,
        )
        .join("\n");
    },
  },

  private: {
    end: 2600,
    frame(ms) {
      const count = 180 + Math.floor(ms / 260);
      const pulse = Math.floor(ms / 140) % 14;
      const bar = Array.from({ length: 14 }, (_, i) =>
        i === pulse ? span("c-li", "█") : span("c-mu", "▪"),
      ).join("");
      return [
        `your-server.dev  ${bar} ${span("c-fg", String(count).padStart(4))}`,
        `third parties    ${span("c-mu", "··············")}    ${span("c-li", "0")}`,
        `${span("c-mu", "cookies 0 · analytics 0 · trackers 0")}`,
      ].join("\n");
    },
  },
});
