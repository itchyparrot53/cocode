import { useColorMode } from "@chakra-ui/react";
import { useEffect, useRef } from "react";

/**
 * The world behind Coco: a field of code glyphs on one canvas, ported from
 * the landing site (site/src/field.ts).
 *
 * - Signal: slow rings ripple out from Coco. Lime only close to him.
 * - Light: the pointer lights the glyphs near it.
 * - Typists: two cursors type short lines of code, which fade (not in calm).
 * - Shockwave: bump `shockKey` and a ring of bright glyphs leaves Coco.
 *
 * Copy is never covered: cells behind elements matching `avoid` (inside the
 * same parent) are dimmed almost to nothing. Coco is found as the parent's
 * `canvas[data-coco]`. The parent must be positioned. Pauses offscreen; one
 * still frame for people who prefer reduced motion.
 */

type Rgb = [number, number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number; dim: number };

const FONT_SIZE = 13;
const LINE = 1.45;
const FRAME_MS = 1000 / 24;
const RAMP = " .·:-=+*";
const CODE = "{}<>;=()[]/*#$%&";

const PALETTES = {
  dark: {
    slate: [96, 114, 150] as Rgb,
    lit: [236, 236, 234] as Rgb,
    lime: [198, 243, 107] as Rgb,
    max: 0.6,
    tag: (hue: number, a: number) => `hsla(${hue}, 70%, 64%, ${a})`,
    ink: "rgba(23,23,27,0.95)",
  },
  light: {
    slate: [140, 140, 150] as Rgb,
    lit: [23, 23, 27] as Rgb,
    lime: [99, 134, 31] as Rgb,
    max: 0.5,
    tag: (hue: number, a: number) => `hsla(${hue}, 65%, 42%, ${a})`,
    ink: "rgba(255,255,255,0.96)",
  },
};

const SNIPPETS = [
  "fn main() {",
  "let pad = Pad::new();",
  "socket.send(edit);",
  "return sync();",
  "if (revision > 0) {",
  "await room.join(id);",
  "cursor.moveTo(42);",
  "op.transform(&other)",
  "const link = share();",
  'greet("Coco");',
  "impl Pad for Doc {",
  "edits.push(op);",
  "// two cursors, one pad",
  "save(&doc).await?;",
  "match msg {",
  "fn hop(&mut self)",
];

const PEOPLE = [
  { name: "Null Pointer", hue: 200 },
  { name: "Rogue Daemon", hue: 14 },
];

function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

type CodeFieldProps = {
  /** Copy to keep clear of, as a selector inside the same parent. */
  avoid?: string;
  /** Slower and dimmer, with nobody typing. */
  calm?: boolean;
  /** Change to send a shockwave out from Coco. */
  shockKey?: number;
};

function CodeField({ avoid = "", calm = false, shockKey }: CodeFieldProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { colorMode } = useColorMode();
  const palette = useRef(PALETTES.dark);
  palette.current = PALETTES[colorMode === "light" ? "light" : "dark"];
  const shock = useRef(-Infinity);
  const redraw = useRef<() => void>();

  useEffect(() => {
    if (shockKey !== undefined) shock.current = performance.now();
  }, [shockKey]);

  // Repaint the still frame when the theme changes under reduced motion.
  useEffect(() => redraw.current?.(), [colorMode]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const host = canvas?.parentElement;
    if (!canvas || !ctx || !host) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const pace = calm ? 0.6 : 1;
    const strength = calm ? 0.7 : 1;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let cellW = FONT_SIZE * 0.6;
    const cellH = FONT_SIZE * LINE;
    let rects: Rect[] = [];
    let coco = { x: -9999, y: -9999, r: 1, rx: 1, ry: 1 };
    const typed = new Map<number, { ch: string; hue: number; born: number }>();
    const font = `500 ${FONT_SIZE}px "Geist Mono Variable", ui-monospace, monospace`;

    const measure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = host.getBoundingClientRect();
      width = box.width;
      height = box.height;
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = font;
      ctx.textBaseline = "top";
      cellW = ctx.measureText("M").width;
      cols = Math.ceil(width / cellW);
      rows = Math.ceil(height / cellH);
      const pad = 14;
      rects = [];
      if (avoid) {
        host.querySelectorAll<HTMLElement>(avoid).forEach((el) => {
          const r = el.getBoundingClientRect();
          rects.push({
            x0: r.left - box.left - pad * 2,
            y0: r.top - box.top - pad,
            x1: r.right - box.left + pad * 2,
            y1: r.bottom - box.top + pad,
            dim: 0.08,
          });
        });
      }
      const c = host.querySelector<HTMLElement>("canvas[data-coco]");
      if (c) {
        const r = c.getBoundingClientRect();
        coco = {
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top + r.height * 0.5,
          r: Math.max(r.width, r.height) / 2,
          rx: r.width * 0.42,
          ry: r.height * 0.55,
        };
      }
    };

    const FEATHER = 36;
    const dimAt = (x: number, y: number) => {
      let d = 1;
      for (const r of rects) {
        const ox = Math.max(r.x0 - x, 0, x - r.x1);
        const oy = Math.max(r.y0 - y, 0, y - r.y1);
        d = Math.min(
          d,
          r.dim + (1 - r.dim) * smooth(Math.hypot(ox, oy) / FEATHER),
        );
      }
      const q = Math.hypot((x - coco.x) / coco.rx, (y - coco.y) / coco.ry);
      d = Math.min(d, 0.04 + 0.96 * smooth((q - 0.7) / 0.55));
      const ex = Math.min(x, width - x) / 120;
      const ey = Math.min(y, height - y) / 90;
      return d * Math.min(1, ex, ey);
    };

    let pointerX = -9999;
    let pointerY = -9999;
    let lightX = -9999;
    let lightY = -9999;

    type Typist = {
      hue: number;
      name: string;
      col: number;
      row: number;
      text: string;
      index: number;
      next: number;
    };
    const typists: Typist[] = (calm ? [] : PEOPLE).map((p, i) => ({
      ...p,
      col: 0,
      row: 0,
      text: "",
      index: 0,
      next: performance.now() + 600 + i * 1400,
    }));

    const place = (t: Typist, now: number) => {
      const text = SNIPPETS[Math.floor(Math.random() * SNIPPETS.length)];
      const side = typists.indexOf(t);
      for (let attempt = 0; attempt < 40; attempt++) {
        const half = Math.floor(cols / 2);
        const minCol = side === 0 ? 3 : half + 2;
        const maxCol = (side === 0 ? half - 2 : cols - 3) - text.length;
        if (maxCol <= minCol) break;
        const col = minCol + Math.floor(Math.random() * (maxCol - minCol));
        const row = 2 + Math.floor(Math.random() * Math.max(1, rows - 4));
        let clear = true;
        for (let k = -1; k <= text.length + 1 && clear; k++) {
          const x = (col + k) * cellW;
          const y = row * cellH + cellH / 2;
          if (dimAt(x, y) < 0.6 || dimAt(x, y - cellH) < 0.6) clear = false;
          if (Math.hypot(x - coco.x, (y - coco.y) * 1.2) < coco.r * 1.35)
            clear = false;
        }
        const other = typists[1 - side];
        if (other?.text && other.row === row) clear = false;
        if (!clear) continue;
        Object.assign(t, { col, row, text, index: 0, next: now + 300 });
        return;
      }
      t.text = "";
      t.next = now + 1500;
    };

    const step = (now: number) => {
      for (const t of typists) {
        if (now < t.next) continue;
        if (!t.text) {
          place(t, now);
          continue;
        }
        if (t.index < t.text.length) {
          const ch = t.text[t.index];
          if (ch !== " ") {
            typed.set(t.row * cols + t.col + t.index, {
              ch,
              hue: t.hue,
              born: now,
            });
          }
          t.index++;
          t.next =
            now +
            (Math.random() < 0.1
              ? 260 + Math.random() * 300
              : 55 + Math.random() * 70);
        } else {
          t.text = "";
          t.next = now + 900 + Math.random() * 1600;
        }
      }
    };

    const draw = (now: number, t: number) => {
      const p = palette.current;
      ctx.clearRect(0, 0, width, height);
      ctx.font = font;
      if (lightX < -5000 || pointerX < -5000) {
        lightX = pointerX;
        lightY = pointerY;
      } else {
        lightX += (pointerX - lightX) * 0.18;
        lightY += (pointerY - lightY) * 0.18;
      }
      const shockR = (now - shock.current) * 0.75;
      const shockOn = shockR < Math.hypot(width, height);

      for (let row = 0; row < rows; row++) {
        const y = row * cellH;
        const cy = y + cellH / 2;
        for (let col = 0; col < cols; col++) {
          const x = col * cellW;
          const cx = x + cellW / 2;
          const dim = dimAt(cx, cy);
          if (dim < 0.02) continue;
          const dx = cx - coco.x;
          const dy = (cy - coco.y) * 1.35;
          const dist = Math.hypot(dx, dy);
          const n = hash(col, row);
          const ring = Math.sin(dist * 0.045 - t * 1.6);
          const drift =
            Math.sin(col * 0.13 + t * 0.35) +
            Math.sin(row * 0.21 - t * 0.27 + col * 0.05);
          let v = ring * 0.55 + drift * 0.3 + (n - 0.5) * 0.5;
          v = Math.max(0, v - 0.35) / 0.9;

          let wave = 0;
          if (shockOn) {
            const band = Math.abs(dist - shockR);
            if (band < 46)
              wave = (1 - band / 46) * Math.max(0, 1 - shockR / 900);
          }
          const light = Math.max(
            0,
            1 - Math.hypot(cx - lightX, cy - lightY) / 190,
          );
          const lit = light * light;
          let level = v * 0.75 + lit * 0.5 + wave * 0.9;
          if (level < 0.1) continue;
          level = Math.min(level, 1);

          const glyph =
            level > 0.7 || wave > 0.3
              ? CODE[Math.floor(n * CODE.length)]
              : RAMP[
                  Math.min(
                    RAMP.length - 1,
                    1 + Math.floor(level * (RAMP.length - 1)),
                  )
                ];
          if (glyph === " ") continue;

          const near = Math.max(0, 1 - dist / (coco.r * 2.6));
          const warm = Math.min(1, lit * 1.4 + wave);
          const k = near * near * 0.85;
          const base = p.slate.map((s, i) => s + (p.lit[i] - s) * warm);
          const r = base[0] + (p.lime[0] - base[0]) * k;
          const g = base[1] + (p.lime[1] - base[1]) * k;
          const b = base[2] + (p.lime[2] - base[2]) * k;
          const alpha = Math.min(
            p.max,
            (0.08 + level * 0.3 + lit * 0.3 + wave * 0.35) * dim * strength,
          );
          ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${alpha.toFixed(3)})`;
          ctx.fillText(glyph, x, y);
        }
      }

      typed.forEach((cell, index) => {
        const age = (now - cell.born) / 1000;
        if (age > 5.5) {
          typed.delete(index);
          return;
        }
        const x = (index % cols) * cellW;
        const y = Math.floor(index / cols) * cellH;
        const fade = age < 3 ? 1 : 1 - (age - 3) / 2.5;
        const alpha = 0.75 * fade * dimAt(x + cellW / 2, y + cellH / 2);
        if (alpha < 0.02) return;
        ctx.fillStyle = p.tag(cell.hue, alpha);
        ctx.fillText(cell.ch, x, y);
      });

      ctx.save();
      for (const t of typists) {
        if (!t.text) continue;
        const x = (t.col + t.index) * cellW;
        const y = t.row * cellH;
        const blink =
          t.index >= t.text.length ? (Math.sin(now / 160) > 0 ? 1 : 0.3) : 1;
        ctx.fillStyle = p.tag(t.hue, 0.9 * blink);
        ctx.shadowColor = p.tag(t.hue, 0.6);
        ctx.shadowBlur = 8;
        ctx.fillRect(x, y + 1, 2, cellH - 2);
        ctx.shadowBlur = 0;
        ctx.font = `600 10px "Geist Variable", ui-sans-serif, system-ui, sans-serif`;
        const w = ctx.measureText(t.name).width + 10;
        const tagX = t.col * cellW;
        const tagY = y - 16;
        ctx.fillStyle = p.tag(t.hue, 0.9);
        ctx.beginPath();
        ctx.roundRect(tagX, tagY, w, 14, 3);
        ctx.fill();
        ctx.fillStyle = p.ink;
        ctx.fillText(t.name, tagX + 5, tagY + 2);
        ctx.font = font;
      }
      ctx.restore();
    };

    const still = () => draw(performance.now(), 0);
    redraw.current = reduceMotion ? still : undefined;
    measure();
    still();
    document.fonts?.ready.then(() => {
      measure();
      still();
    });
    const resize = new ResizeObserver(() => {
      measure();
      if (reduceMotion) still();
    });
    resize.observe(host);
    if (reduceMotion) return () => resize.disconnect();

    const onPointer = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      pointerX = event.clientX - box.left;
      pointerY = event.clientY - box.top;
    };
    const onLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    host.addEventListener("pointerleave", onLeave);

    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(host);

    const start = performance.now();
    let last = 0;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!visible || document.hidden || now - last < FRAME_MS) return;
      last = now;
      step(now);
      draw(now, ((now - start) / 1000) * pace);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, [avoid, calm]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    />
  );
}

export default CodeField;
