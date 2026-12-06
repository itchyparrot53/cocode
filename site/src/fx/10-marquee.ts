// fx-10: a carousel of languages under the features. It drifts slowly,
// pauses while the pointer is on it, and can be dragged. People who prefer
// less motion get a still, wrapped list.
import { $, animate, reduceMotion } from "./util";

const LANGUAGES = [
  "Rust",
  "TypeScript",
  "Python",
  "Go",
  "JavaScript",
  "C",
  "C++",
  "C#",
  "Java",
  "Kotlin",
  "Swift",
  "Ruby",
  "PHP",
  "Elixir",
  "Haskell",
  "Scala",
  "Lua",
  "Dart",
  "R",
  "Julia",
  "SQL",
  "GraphQL",
  "HTML",
  "CSS",
  "SCSS",
  "Markdown",
  "YAML",
  "JSON",
  "TOML",
  "Dockerfile",
  "Shell",
  "PowerShell",
  "Perl",
  "Clojure",
  "F#",
  "OCaml",
  "Solidity",
  "Zig",
  "Objective-C",
  "Pascal",
  "Scheme",
  "Protobuf",
  "HCL",
];

const host = $("[data-marquee]");
const track = $("[data-marquee-track]");

if (host && track) {
  const once = LANGUAGES.map((l) => `<span>${l}</span>`).join("");
  if (reduceMotion) {
    host.classList.add("still");
    track.innerHTML = once;
  } else {
    track.innerHTML = once + once;
    let half = 0;
    let offset = 0;
    let last = 0;
    let paused = false;
    let dragX: number | null = null;
    const measure = () => {
      const second = track.children[LANGUAGES.length] as HTMLElement;
      half = second.offsetLeft - (track.children[0] as HTMLElement).offsetLeft;
    };
    const wrap = (v: number) => ((v % half) + half) % half;
    const paint = () => {
      track.style.transform = `translate3d(${-offset}px,0,0)`;
    };
    measure();
    document.fonts?.ready.then(measure);
    new ResizeObserver(measure).observe(host);

    host.addEventListener("pointerenter", () => (paused = true));
    host.addEventListener("pointerleave", () => {
      paused = false;
      dragX = null;
    });
    host.addEventListener("pointerdown", (e) => {
      dragX = e.clientX;
      host.setPointerCapture(e.pointerId);
      host.classList.add("dragging");
    });
    host.addEventListener("pointermove", (e) => {
      if (dragX === null || !half) return;
      offset = wrap(offset - (e.clientX - dragX));
      dragX = e.clientX;
      paint();
    });
    const release = () => {
      dragX = null;
      host.classList.remove("dragging");
    };
    host.addEventListener("pointerup", release);
    host.addEventListener("pointercancel", release);

    animate(host, 60, (now) => {
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      if (paused || dragX !== null || !half) return;
      offset = wrap(offset + dt * 0.025);
      paint();
    });
  }
}
