// fx-04: small pictures in the three step cards. Each plays once when it
// scrolls into view, then stays on its final frame.
import { cursor, padId, runArts, span, tag } from "./util";

const LIME = 82;
const NULL = 200;
const ROGUE = 14;

/** How many of n characters are typed at ms, typing from `from` at `per` ms each. */
const typed = (ms: number, from: number, per: number, n: number) =>
  Math.max(0, Math.min(n, Math.floor((ms - from) / per)));

runArts({
  // 01 Open a pad: the button is pressed and today's link types out.
  "step-new": {
    end: 2400,
    frame(t) {
      const id = padId(1);
      const pressed = t > 500 && t < 900;
      const n = typed(t, 1000, 45, id.length);
      const done = n === id.length;
      return [
        span(pressed ? "chip on" : "chip", "New pad"),
        `${span("c-mu", "/#")}${span("c-fg", id.slice(0, n))}${t > 900 && !done ? cursor(LIME) : ""}`,
        done ? `${span("c-li", "✓")} pad ready` : "",
        done ? span("c-mu", "share the link") : "",
      ].join("\n");
    },
  },

  // 02 Send the link: copied, then people arrive one by one.
  "step-share": {
    end: 4100,
    frame(t) {
      const copied = t > 700;
      const people = [NULL, ROGUE, 280].filter((_, i) => t > 1800 + i * 700);
      const dots = people.map((h) => span("c-hue", "●", h)).join(" ");
      return [
        span(copied ? "chip on" : "chip", copied ? "Copied ✓" : "Share"),
        t > 1200 ? span("c-mu", "→ sent to #pairing") : "",
        people.length
          ? `${dots}  ${span("c-fg", `${people.length + 1} people here`)}`
          : "",
        t > 4000 ? span("c-li", "everyone's in") : "",
      ].join("\n");
    },
  },

  // 03 Code together: two cursors on one line. Null Pointer types in front of
  // Rogue Daemon, and Rogue Daemon's cursor moves along to make room.
  "step-together": {
    end: 2300,
    frame(t) {
      const a = "return ";
      const b = " + name;";
      const na = typed(t, 700, 130, a.length);
      const nb = typed(t, 950, 150, b.length);
      return [
        `${tag("Null Pointer", NULL)} ${tag("Rogue Daemon", ROGUE)}`,
        `${span("t-k", "fn")} greet(name) {`,
        `  ${span("t-k", a.slice(0, na))}${cursor(NULL)}${span("t-s", '"hi, "')}${b.slice(0, nb)}${cursor(ROGUE)}`,
        "}",
      ].join("\n");
    },
  },
});
