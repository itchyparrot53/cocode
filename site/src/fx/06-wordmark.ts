// fx-06: "CoCode" across the footer in glyphs, drawn the way Coco is drawn:
// density from the letterforms, a slow lime sweep, and the pointer as a light.
import { $, animate, clamp, reduceMotion } from "./util";

const RAMP = " .:-=+*#%@";
const CODE = "{}<>;=()[]/*#$%&";

const canvas = $<HTMLCanvasElement>("[data-wordmark]");
const ctx = canvas?.getContext("2d");

if (canvas && ctx) {
  let cols = 0;
  let rows = 0;
  let cellW = 0;
  let cellH = 0;
  let font = "";
  let density: Float32Array = new Float32Array(0);
  let pointerX = -9999;
  let pointerY = -9999;

  const hash = (i: number) => {
    let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13;
    return ((Math.imul(h, 0xc2b2ae35) ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const measure = () => {
    const width = canvas.clientWidth;
    if (!width) return;
    const size = clamp(width / 150, 6, 10);
    font = `600 ${size}px "Geist Mono", ui-monospace, monospace`;
    ctx.font = font;
    cellW = ctx.measureText("M").width;
    cellH = size * 1.18;
    cols = Math.floor(width / cellW);

    // Draw the word into a small offscreen canvas, 4 samples per cell each way,
    // squashed vertically so the cells' tall shape gives normal proportions.
    const S = 4;
    const off = document.createElement("canvas");
    const octx = off.getContext("2d")!;
    octx.font = `700 100px Geist, ui-sans-serif, system-ui, sans-serif`;
    const m = octx.measureText("CoCode");
    const textW = m.width;
    const textH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const scale = (cols * S * 0.995) / textW;
    const squash = cellW / cellH;
    rows = Math.ceil((textH * scale * squash) / S) + 1;
    off.width = cols * S;
    off.height = rows * S;
    octx.font = `700 100px Geist, ui-sans-serif, system-ui, sans-serif`;
    octx.fillStyle = "#fff";
    octx.setTransform(
      scale,
      0,
      0,
      scale * squash,
      (cols * S - textW * scale) / 2,
      S * 0.5,
    );
    // Alphabetic baseline at the ascent puts the top of the letters at 0.
    octx.textBaseline = "alphabetic";
    octx.fillText("CoCode", 0, m.actualBoundingBoxAscent);
    const data = octx.getImageData(0, 0, off.width, off.height).data;
    density = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let sum = 0;
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            sum += data[((r * S + y) * off.width + c * S + x) * 4 + 3];
          }
        }
        density[r * cols + c] = sum / (S * S * 255);
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(rows * cellH * dpr);
    canvas.style.height = `${rows * cellH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (t: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = font;
    ctx.textBaseline = "top";
    // A diagonal lime sweep crosses the word every few seconds.
    const sweep = ((t * 0.16) % 1.6) * (cols + rows * 2) - rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const d = density[i];
        if (d < 0.06) continue;
        const x = c * cellW;
        const y = r * cellH;
        const light = Math.max(
          0,
          1 -
            Math.hypot(
              x + cellW / 2 - pointerX,
              (y + cellH / 2 - pointerY) * 1.4,
            ) /
              150,
        );
        const band = Math.max(0, 1 - Math.abs(c + r * 2 - sweep) / 7);
        const n = hash(i);
        const flicker = 0.5 + 0.5 * Math.sin(t * 1.3 + n * 40);
        const hot = Math.max(light * light, band * 0.7);
        const glyph =
          hot > 0.35 && n > 0.35
            ? CODE[Math.floor(n * CODE.length)]
            : RAMP[
                Math.min(
                  RAMP.length - 1,
                  1 + Math.floor(d * (RAMP.length - 1.2)),
                )
              ];
        const k = Math.min(1, hot * 1.2);
        const R = 104 + (198 - 104) * k;
        const G = 104 + (243 - 104) * k;
        const B = 114 + (107 - 114) * k;
        const a =
          (0.26 + d * 0.42 + flicker * 0.08) * (1 - k) + (0.55 + k * 0.4) * k;
        ctx.fillStyle = `rgba(${R | 0},${G | 0},${B | 0},${Math.min(1, a).toFixed(3)})`;
        ctx.fillText(glyph, x, y);
      }
    }
  };

  const start = performance.now();
  const ready = () => {
    measure();
    draw(2.5);
  };
  (document.fonts?.ready ?? Promise.resolve()).then(ready);
  new ResizeObserver(ready).observe(canvas.parentElement!);

  if (!reduceMotion) {
    window.addEventListener(
      "pointermove",
      (e) => {
        const box = canvas.getBoundingClientRect();
        pointerX = e.clientX - box.left;
        pointerY = e.clientY - box.top;
      },
      { passive: true },
    );
    animate(canvas, 20, (now) => draw((now - start) / 1000));
  }
}
