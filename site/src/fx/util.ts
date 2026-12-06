/** Helpers shared by the fx modules. */

export const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

export const finePointer = window.matchMedia(
  "(hover: hover) and (pointer: fine)",
).matches;

export const $ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => root.querySelector<T>(selector);

export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => [...root.querySelectorAll<T>(selector)];

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, v));

/**
 * Calls tick about `fps` times a second while the element is on screen and
 * the tab is visible. Returns nothing: it stops by itself when offscreen.
 */
export function animate(
  el: Element,
  fps: number,
  tick: (now: number) => void,
  margin = "120px",
) {
  let visible = false;
  let last = 0;
  let raf = 0;
  const frame = (now: number) => {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / fps - 2) return;
    last = now;
    tick(now);
  };
  const kick = () => {
    if (visible && !document.hidden && !raf) raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      kick();
    },
    { rootMargin: margin },
  ).observe(el);
  document.addEventListener("visibilitychange", kick);
}

/** Runs once, the first time the element is mostly on screen. */
export function onceVisible(el: Element, run: () => void, threshold = 0.5) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      run();
    },
    { threshold },
  );
  observer.observe(el);
}

/** A colour-able span. `h` is a hue for the c-hue, cur and tag classes. */
export const span = (cls: string, text: string, h?: number) =>
  `<span class="${cls}"${h === undefined ? "" : ` style="--h:${h}"`}>${text}</span>`;
export const cursor = (h: number) => span("cur", "", h);
export const tag = (name: string, h: number) => span("tag", esc(name), h);

/**
 * ASCII animations: each `[data-art]` element plays once, from a function of
 * the time since it first came into view, and then holds its final frame at
 * `end` ms. People who prefer less motion see only the final frame.
 */
export type Art = { frame: (ms: number) => string; end: number };

export function runArts(arts: Record<string, Art>) {
  for (const el of $$("[data-art]")) {
    const art = arts[el.dataset.art || ""];
    if (!art) continue;
    let drawn = "";
    const draw = (ms: number) => {
      const html = art.frame(Math.min(ms, art.end));
      if (html !== drawn) el.innerHTML = drawn = html;
    };
    if (reduceMotion) {
      draw(art.end);
      continue;
    }
    draw(0);
    onceVisible(
      el,
      () => {
        const start = performance.now();
        let last = 0;
        const tick = (now: number) => {
          const ms = now - start;
          if (ms >= art.end) return draw(art.end);
          requestAnimationFrame(tick);
          if (now - last < 80) return;
          last = now;
          draw(ms);
        };
        requestAnimationFrame(tick);
      },
      0.6,
    );
  }
}

/** Today's pad link, in the app's own format: 20261206sun-async-kernel. */
const MODS = [
  "async",
  "rogue",
  "lazy",
  "atomic",
  "silent",
  "binary",
  "quantum",
  "stack",
];
const THINGS = [
  "kernel",
  "socket",
  "daemon",
  "cursor",
  "packet",
  "lambda",
  "buffer",
  "thread",
];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export function padId(seed: number) {
  const d = new Date();
  const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `${date}${DAYS[d.getDay()]}-${MODS[seed % MODS.length]}-${THINGS[(seed * 5 + 3) % THINGS.length]}`;
}
