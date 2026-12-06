// fx-09: ASCII dividers. A row of faint dots that ripples out from the
// centre when it scrolls into view, then keeps a slow wave running through it.
import { $$, animate, reduceMotion } from "./util";

const RAMP = "··:-=+*#";
const CODE = "{}<>;=()/*";

for (const host of $$("[data-rule]")) {
  const canvas = document.createElement("canvas");
  host.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) continue;

  let width = 0;
  let height = 0;
  let cellW = 7.8;
  let x0 = 0;
  let cols = 0;
  let enteredAt = -1;
  let pointerX = -9999;
  let pointerY = -9999;
  const FONT = `500 13px "Geist Mono", ui-monospace, monospace`;

  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = host.clientWidth;
    height = host.clientHeight;
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT;
    cellW = ctx.measureText("M").width;
    // Line up with the page's content column.
    const gutter =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--gutter"),
      ) || 24;
    const inner = Math.min(width - gutter * 2, 1120);
    cols = Math.floor(inner / cellW);
    x0 = (width - cols * cellW) / 2;
  };

  const draw = (now: number) => {
    ctx.clearRect(0, 0, width, height);
    ctx.font = FONT;
    ctx.textBaseline = "middle";
    const t = now / 1000;
    const since = enteredAt < 0 ? 99 : (now - enteredAt) / 1000;
    const mid = cols / 2;
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * cellW;
      const edge = Math.min(1, Math.min(c, cols - c) / 14);
      // Ripple out from the centre on entry.
      const ring =
        Math.max(0, 1 - Math.abs(Math.abs(c - mid) - since * 70) / 6) *
        Math.max(0, 1 - since / 1.6);
      // A slow wave that keeps travelling.
      const wave = Math.max(0, Math.sin(c * 0.09 - t * 1.4)) ** 6 * 0.55;
      const lit = Math.max(
        0,
        1 - Math.hypot(x - pointerX, (height / 2 - pointerY) * 2) / 120,
      );
      const v = Math.min(1, Math.max(ring, wave, lit * lit));
      const glyph =
        v > 0.65
          ? CODE[(c * 7) % CODE.length]
          : RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
      const k = Math.min(1, ring * 1.3 + lit);
      const r = 90 + (198 - 90) * k;
      const g = 90 + (243 - 90) * k;
      const b = 100 + (107 - 100) * k;
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${((0.28 + v * 0.6) * edge).toFixed(3)})`;
      ctx.fillText(glyph, x, height / 2);
    }
  };

  measure();
  draw(performance.now());
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    measure();
    draw(performance.now());
  });
  new ResizeObserver(() => {
    measure();
    draw(performance.now());
  }).observe(host);

  if (!reduceMotion) {
    new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && enteredAt < 0)
          enteredAt = performance.now();
      },
      { threshold: 1 },
    ).observe(host);
    window.addEventListener(
      "pointermove",
      (e) => {
        const box = host.getBoundingClientRect();
        pointerX = e.clientX - box.left;
        pointerY = e.clientY - box.top;
      },
      { passive: true },
    );
    animate(host, 20, draw);
  }
}
