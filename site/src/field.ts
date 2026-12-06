/**
 * The world behind Coco on the landing page: a field of code glyphs drawn on
 * one canvas.
 *
 * - Signal: slow waves of glyphs ripple out from Coco, as if his antenna is
 *   broadcasting. Lime only close to him (his halo); slate to white elsewhere.
 * - Light: the pointer lights the glyphs near it, like Coco's key light.
 * - Collaborators: two cursors type short lines of real code into the field.
 *   Their lines fade out a few seconds later.
 * - Shockwave: clicking Coco sends a ring of bright glyphs across the field.
 *
 * Text is never covered: cells behind the headline, copy and buttons are
 * dimmed almost to nothing. Pauses offscreen; one still frame for people who
 * prefer reduced motion.
 */

type Rgb = [number, number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number; dim: number };

const FONT_SIZE = 13;
const LINE = 1.45;
const FRAME_MS = 1000 / 24;
const RAMP = " .·:-=+*";
const CODE = "{}<>;=()[]/*#$%&";
const SLATE: Rgb = [96, 114, 150];
const LIT: Rgb = [236, 236, 234];
const LIME: Rgb = [198, 243, 107];

/** Lines the collaborators type, kept short so they fit beside the copy. */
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
  "while let Some(msg)",
  'greet("Coco");',
  "impl Pad for Doc {",
  "edits.push(op);",
  "// two cursors, one pad",
  "save(&doc).await?;",
  "match msg {",
  "fn hop(&mut self)",
  'console.log("hi");',
];

const PEOPLE = [
  { name: "Null Pointer", hue: 200 },
  { name: "Rogue Daemon", hue: 14 },
];

function hsl(hue: number, alpha: number): string {
  return `hsla(${hue}, 70%, 64%, ${alpha.toFixed(3)})`;
}

function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function mount(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const hero = canvas.parentElement;
  if (!ctx || !hero) return;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  // fx-07: data-field="calm" is a slower, dimmer field with nobody typing
  // (used behind the closing call to action); data-avoid lists the copy to
  // keep clear of.
  const calm = canvas.dataset.field === "calm";
  const avoid =
    canvas.dataset.avoid ||
    ".status-pill, .display, .lede, .hero-buttons, .facts";
  const pace = calm ? 0.6 : 1;
  const strength = calm ? 0.75 : 1;

  let width = 0;
  let height = 0;
  let cols = 0;
  let rows = 0;
  let cellW = FONT_SIZE * 0.6;
  const cellH = FONT_SIZE * LINE;
  let rects: Rect[] = [];
  let coco = { x: 0, y: 0, r: 0, rx: 1, ry: 1 };
  // Glyphs the collaborators have typed: cell index -> what and when.
  const typed = new Map<number, { ch: string; hue: number; born: number }>();

  const font = `500 ${FONT_SIZE}px "Geist Mono", ui-monospace, monospace`;

  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = hero.getBoundingClientRect();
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

    // Keep text readable: dim the field behind every piece of copy.
    const pad = 14;
    rects = [];
    for (const el of hero.querySelectorAll<HTMLElement>(avoid)) {
      const r = el.getBoundingClientRect();
      rects.push({
        x0: r.left - box.left - pad * 2,
        y0: r.top - box.top - pad,
        x1: r.right - box.left + pad * 2,
        y1: r.bottom - box.top + pad,
        dim: el.matches(".facts") ? 0.35 : 0.08,
      });
    }
    const c = hero.querySelector<HTMLElement>("canvas[data-coco]");
    if (c) {
      const r = c.getBoundingClientRect();
      coco = {
        x: r.left - box.left + r.width / 2,
        y: r.top - box.top + r.height * 0.5,
        r: Math.max(r.width, r.height) / 2,
        // A soft oval around his body and antenna, not a box.
        rx: r.width * 0.42,
        ry: r.height * 0.55,
      };
    }
  };

  const smooth = (t: number) => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
  };
  const FEATHER = 36;

  const dimAt = (x: number, y: number) => {
    let d = 1;
    // Behind copy: dimmed, with edges that fade rather than stop.
    for (const r of rects) {
      const ox = Math.max(r.x0 - x, 0, x - r.x1);
      const oy = Math.max(r.y0 - y, 0, y - r.y1);
      const out = smooth(Math.hypot(ox, oy) / FEATHER);
      d = Math.min(d, r.dim + (1 - r.dim) * out);
    }
    // Behind Coco: a soft oval that clears gradually towards his outline.
    const q = Math.hypot((x - coco.x) / coco.rx, (y - coco.y) / coco.ry);
    d = Math.min(d, 0.04 + 0.96 * smooth((q - 0.7) / 0.55));
    // Fade towards the edges of the hero.
    const ex = Math.min(x, width - x) / 120;
    const ey = Math.min(y, height - y) / 90;
    return d * Math.min(1, ex, ey);
  };

  // Pointer light, eased so it glides.
  let pointerX = -9999;
  let pointerY = -9999;
  let lightX = -9999;
  let lightY = -9999;
  let shockStart = -Infinity;

  // Collaborators: each types one line, pauses, then starts another elsewhere.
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
    // Find a spot where the whole line sits on open field, away from the copy,
    // Coco and the other cursor. Left half for one person, right for the other.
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
        // The line, and the row above it where the name tag sits.
        if (dimAt(x, y) < 0.6 || dimAt(x, y - cellH) < 0.6) clear = false;
        // Give Coco room: no typing right beside him.
        if (Math.hypot(x - coco.x, (y - coco.y) * 1.2) < coco.r * 1.35)
          clear = false;
      }
      const other = typists[1 - side];
      if (other.text && other.row === row) clear = false;
      if (!clear) continue;
      t.col = col;
      t.row = row;
      t.text = text;
      t.index = 0;
      t.next = now + 300;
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
        // A person's rhythm: quick bursts, the odd pause.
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
    ctx.clearRect(0, 0, width, height);
    ctx.font = font;
    // Glide towards the pointer, but appear in place rather than sweeping in.
    if (lightX < -5000 || pointerX < -5000) {
      lightX = pointerX;
      lightY = pointerY;
    } else {
      lightX += (pointerX - lightX) * 0.18;
      lightY += (pointerY - lightY) * 0.18;
    }
    const shockR = (now - shockStart) * 0.75;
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

        // The signal: rings leaving Coco, crossed with a slow drift.
        const ring = Math.sin(dist * 0.045 - t * 1.6);
        const drift =
          Math.sin(col * 0.13 + t * 0.35) +
          Math.sin(row * 0.21 - t * 0.27 + col * 0.05);
        let v = ring * 0.55 + drift * 0.3 + (n - 0.5) * 0.5;
        v = Math.max(0, v - 0.35) / 0.9;

        // Shockwave from a click.
        let shock = 0;
        if (shockOn) {
          const band = Math.abs(dist - shockR);
          if (band < 46)
            shock = (1 - band / 46) * Math.max(0, 1 - shockR / 900);
        }

        // Pointer light.
        const lx = cx - lightX;
        const ly = cy - lightY;
        const light = Math.max(0, 1 - Math.hypot(lx, ly) / 190);
        const lit = light * light;

        let level = v * 0.75 + lit * 0.5 + shock * 0.9;
        if (level < 0.1) continue;
        level = Math.min(level, 1);

        const glyph =
          level > 0.7 || shock > 0.3
            ? CODE[Math.floor(n * CODE.length)]
            : RAMP[
                Math.min(
                  RAMP.length - 1,
                  1 + Math.floor(level * (RAMP.length - 1)),
                )
              ];
        if (glyph === " ") continue;

        // Lime halo near Coco, otherwise slate warming to white in the light.
        const near = Math.max(0, 1 - dist / (coco.r * 2.6));
        const warm = Math.min(1, lit * 1.4 + shock);
        const base: Rgb = [
          SLATE[0] + (LIT[0] - SLATE[0]) * warm,
          SLATE[1] + (LIT[1] - SLATE[1]) * warm,
          SLATE[2] + (LIT[2] - SLATE[2]) * warm,
        ];
        const k = near * near * 0.85;
        const r = base[0] + (LIME[0] - base[0]) * k;
        const g = base[1] + (LIME[1] - base[1]) * k;
        const b = base[2] + (LIME[2] - base[2]) * k;
        const alpha = Math.min(
          0.6,
          (0.08 + level * 0.3 + lit * 0.3 + shock * 0.35) * dim * strength,
        );
        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${alpha.toFixed(3)})`;
        ctx.fillText(glyph, x, y);
      }
    }

    // Typed code, fading out after a few seconds.
    for (const [index, cell] of typed) {
      const age = (now - cell.born) / 1000;
      if (age > 5.5) {
        typed.delete(index);
        continue;
      }
      const x = (index % cols) * cellW;
      const y = Math.floor(index / cols) * cellH;
      const fade = age < 3 ? 1 : 1 - (age - 3) / 2.5;
      const alpha = 0.7 * fade * dimAt(x + cellW / 2, y + cellH / 2);
      if (alpha < 0.02) continue;
      ctx.fillStyle = hsl(cell.hue, alpha);
      ctx.fillText(cell.ch, x, y);
    }

    // The cursors and their name tags.
    ctx.save();
    for (const t of typists) {
      if (!t.text) continue;
      const x = (t.col + t.index) * cellW;
      const y = t.row * cellH;
      const blink =
        t.index >= t.text.length ? (Math.sin(now / 160) > 0 ? 1 : 0.3) : 1;
      ctx.fillStyle = hsl(t.hue, 0.9 * blink);
      ctx.shadowColor = hsl(t.hue, 0.6);
      ctx.shadowBlur = 8;
      ctx.fillRect(x, y + 1, 2, cellH - 2);
      ctx.shadowBlur = 0;
      ctx.font = `600 10px "Geist", ui-sans-serif, system-ui, sans-serif`;
      const w = ctx.measureText(t.name).width + 10;
      const tagX = t.col * cellW;
      const tagY = y - 16;
      ctx.fillStyle = hsl(t.hue, 0.85);
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, w, 14, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(23,23,27,0.95)";
      ctx.fillText(t.name, tagX + 5, tagY + 2);
      ctx.font = font;
    }
    ctx.restore();
  };

  measure();
  document.fonts?.ready.then(() => {
    measure();
    if (reduceMotion) draw(performance.now(), 0);
  });
  new ResizeObserver(() => {
    measure();
    if (reduceMotion) draw(performance.now(), 0);
  }).observe(hero);

  if (reduceMotion) {
    draw(performance.now(), 0);
    return;
  }

  window.addEventListener(
    "pointermove",
    (event) => {
      const box = hero.getBoundingClientRect();
      pointerX = event.clientX - box.left;
      pointerY = event.clientY - box.top;
    },
    { passive: true },
  );
  hero.addEventListener("pointerleave", () => {
    pointerX = -9999;
    pointerY = -9999;
  });
  // Only this field's own Coco sends a shockwave through it.
  hero.addEventListener("coco:hop", () => {
    shockStart = performance.now();
  });

  let visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(hero);

  const start = performance.now();
  let last = 0;
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (!visible || document.hidden || now - last < FRAME_MS) return;
    last = now;
    step(now);
    draw(now, ((now - start) / 1000) * pace);
  };
  requestAnimationFrame(tick);
}

document
  .querySelectorAll<HTMLCanvasElement>("canvas[data-field]")
  .forEach(mount);
