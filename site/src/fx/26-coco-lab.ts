// fx-26: Coco's playground. One canvas, one grid of characters: the stage,
// the floor, Coco (the app's own renderer), speech bubbles and particles are
// all text. Click him to hop, drag him, click the stage and he walks over,
// rub him for hearts, feed him code, switch the lights off and use the
// pointer as a torch, or leave him alone and he falls asleep.
import { Cell, Mood, renderCoco } from "../../../src/mascot/coco";
import { $, $$, reduceMotion } from "./util";

type Rgb = [number, number, number];
const LIT: Rgb = [236, 236, 234];
const SHADE: Rgb = [96, 114, 150];
const LIME: Rgb = [198, 243, 107];
const FLOOR: Rgb = [130, 130, 138];
const DIM: Rgb = [92, 92, 102];
const PINK: Rgb = [255, 128, 170];
const CODE = "{}<>;=()[]/*#$%&";
const RAMP = " .·:-=+*";
const FRAME_MS = 1000 / 30;
const SLEEP_AFTER = 20000;

const CAPTIONS: Record<Mood, string> = {
  idle: "Idle. Looks around and blinks. You'll meet him on the welcome page.",
  happy: "Happy. When someone joins your pad, or you give him a pat.",
  guard: "Guard. Narrowed eyes, calm. He watches over locked pads.",
  sleepy: "Sleepy. Dozes while the server wakes up.",
};
const MOOD_LINES: Record<Mood, string> = {
  idle: "Hi, I'm Coco.",
  happy: "Someone joined? Hi!",
  guard: "Locked pad. Password, please.",
  sleepy: "Waking up the server... zz",
};
const CLICK_LINES = [
  "Wheee!",
  "Again!",
  "{ boing }",
  "That's my antenna.",
  "Synced!",
  "Hop, hop.",
];
const YUM = [
  "Tasty.",
  "{ yum }",
  "More semicolons, please.",
  "Nom. Synced.",
  "Crunchy. Zero bugs.",
  "Compiles. Delicious.",
];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: Rgb;
  born: number;
  life: number;
  kind: "spark" | "food" | "heart" | "dust" | "bang";
  delay?: number;
};

function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const rgba = (c: Rgb, a: number) =>
  `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const lab = $("[data-coco-lab]");
const canvas = lab ? $<HTMLCanvasElement>("[data-lab-canvas]", lab) : null;
const ctx = canvas?.getContext("2d");

if (lab && canvas && ctx) {
  const stage = canvas.parentElement!;
  const caption = $("[data-lab-caption]");
  const say = $("[data-lab-say]", lab);
  const count = $("[data-lab-count]", lab);
  const feed = $<HTMLFormElement>("[data-lab-feed]", lab);
  const input = $<HTMLInputElement>("input", feed || lab);
  const moodButtons = $$<HTMLButtonElement>("[data-lab-mood]", lab);
  const lightsButton = $<HTMLButtonElement>("[data-lab-lights]", lab);

  // Grid geometry, recomputed on resize.
  let W = 0;
  let H = 0;
  let F = 11;
  let cellW = 6.6;
  let cellH = 13.2;
  let cols = 0;
  let rows = 0;
  let cr = 24; // Coco's grid rows; his columns are twice that
  let cc = 48;
  let floorRow = 0;
  let font = "";

  // Coco's state.
  let x = 0; // centre column
  let targetX: number | null = null;
  let walkPhase = 0;
  let baseMood: Mood = "idle";
  let sleeping = false;
  let held = false;
  let heldOffset = 0;
  let downAt = { x: 0, y: 0 };
  let moved = 0;
  let dragVel = 0;
  let hopStart = -Infinity;
  let hopSize = 1;
  let happyUntil = 0;
  let guardUntil = 0;
  let lookX = 0;
  let lookY = 0;
  let lightX = -0.7;
  let lightY = -0.7;
  let lean = 0;
  let lightsOff = false;
  let eaten = 0;
  let petDistance = 0;
  let hearts = 0;
  let lastInteraction = performance.now();
  let lastPointer = -Infinity;
  let pointer = { x: -9999, y: -9999, inside: false };
  let shock = { x: 0, y: 0, start: -Infinity };
  let particles: Particle[] = [];
  let bubble: { text: string; born: number; until: number } | null = null;
  let lastCells: (Cell | null)[] = [];
  let gx = 0;
  let gy = 0;

  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = stage.getBoundingClientRect();
    const oldCols = cols;
    W = box.width;
    H = box.height;
    F = W < 640 ? 8 : W < 900 ? 9.5 : 11;
    font = `500 ${F}px "Geist Mono", ui-monospace, monospace`;
    canvas.width = Math.ceil(W * dpr);
    canvas.height = Math.ceil(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = font;
    cellW = ctx.measureText("M").width;
    cellH = F * 1.2;
    cols = Math.floor(W / cellW);
    rows = Math.floor(H / cellH);
    cr = Math.max(16, Math.round(rows * 0.7));
    cc = cr * 2;
    floorRow = rows - 4;
    x = oldCols ? (x / oldCols) * cols : cols / 2;
    x = clamp(x, cc / 2 + 1, cols - cc / 2 - 1);
  };

  const minX = () => cc * 0.42 + 1;
  const maxX = () => cols - cc * 0.42 - 1;
  const mouth = (hop: number) => ({
    x,
    y: gy + cr * 0.7 - hop * cr * 0.08,
  });
  const headTop = () => gy + cr * 0.16;

  const mood = (now: number): Mood => {
    if (sleeping) return "sleepy";
    if (now < guardUntil) return "guard";
    if (baseMood === "idle" && (now < happyUntil || overCoco())) return "happy";
    return baseMood;
  };

  // Is the pointer on one of Coco's cells?
  const cellAt = (px: number, py: number) => {
    const c = Math.floor(px / cellW) - gx;
    const r = Math.floor(py / cellH) - gy;
    if (c < 0 || r < 0 || c >= cc || r >= cr) return null;
    return lastCells[r * cc + c] ?? null;
  };
  const overCoco = () => {
    if (!pointer.inside) return false;
    const cell = cellAt(pointer.x, pointer.y);
    return !!cell && cell.kind !== "shadow";
  };

  // Things Coco says.
  const speak = (text: string, ms = 2600) => {
    const now = performance.now();
    bubble = { text, born: now, until: now + ms + text.length * 30 };
    if (say) say.textContent = text;
    if (reduceMotion) draw(now);
  };

  const spawn = (p: Omit<Particle, "born">) => {
    if (reduceMotion) return;
    particles.push({ ...p, born: performance.now() });
  };

  const hop = (size = 1) => {
    hopStart = performance.now();
    hopSize = size;
  };

  const touch = () => {
    const now = performance.now();
    lastInteraction = now;
    if (sleeping) {
      sleeping = false;
      hop(0.5);
      spawn({
        x: x + 2,
        y: headTop() - 2,
        vx: 0,
        vy: -3,
        text: "!",
        color: LIME,
        life: 900,
        kind: "bang",
      });
      speak("I'm up! I'm up.");
    }
  };

  const burstFrom = (cx: number, cy: number) => {
    for (let k = 0; k < 14; k++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
      const speed = 14 + Math.random() * 16;
      spawn({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed * 1.6,
        vy: Math.sin(angle) * speed,
        text: CODE[Math.floor(Math.random() * CODE.length)],
        color: Math.random() < 0.6 ? LIME : LIT,
        life: 1100 + Math.random() * 400,
        kind: "spark",
      });
    }
  };

  const dust = () => {
    for (let k = 0; k < 8; k++) {
      const side = k % 2 ? 1 : -1;
      spawn({
        x: x + side * cc * 0.28,
        y: floorRow,
        vx: side * (6 + Math.random() * 10),
        vy: -2 - Math.random() * 3,
        text: ".:'"[k % 3],
        color: FLOOR,
        life: 600,
        kind: "dust",
      });
    }
  };

  const clickCoco = () => {
    const now = performance.now();
    hop(1);
    happyUntil = now + 1600;
    shock = { x: x * cellW, y: (gy + cr * 0.5) * cellH, start: now };
    burstFrom(x, headTop());
    speak(CLICK_LINES[Math.floor(Math.random() * CLICK_LINES.length)]);
  };

  // Feeding: each character flies into his mouth.
  let pendingReply: string | null = null;
  let foodLeft = 0;
  const reply = (text: string): string => {
    const t = text.toLowerCase();
    if (/\b(bug|error|panic|crash)/.test(t)) {
      guardUntil = performance.now() + 3500;
      return "A bug? Not on my watch.";
    }
    if (/(password|secret|lock|token)/.test(t)) {
      guardUntil = performance.now() + 3500;
      return "I'll keep that locked up.";
    }
    if (/(sleep|tired|zz|night)/.test(t)) {
      setTimeout(() => (sleeping = true), 1800);
      return "Five more minutes...";
    }
    if (/(rust|cargo|crab|ferris)/.test(t))
      return "Tastes like Rust. Memory safe.";
    if (/\b(hi|hello|hey|yo)\b/.test(t)) return "Hi! Want to code together?";
    if (/coco/.test(t)) return "That's me!";
    if (/(coffee|tea)/.test(t)) return "Caffeine.compile()";
    return YUM[Math.floor(Math.random() * YUM.length)];
  };

  const feedText = (text: string) => {
    touch();
    const chars = [...text].filter((ch) => ch.trim());
    if (!chars.length) return;
    const answer = reply(text);
    if (reduceMotion) {
      eaten += chars.length;
      if (count) count.textContent = `${eaten} chars eaten`;
      speak(answer);
      return;
    }
    // Launch from where the text sits in the input, just below the stage.
    const box = canvas.getBoundingClientRect();
    const inBox = input!.getBoundingClientRect();
    const charPx = parseFloat(getComputedStyle(input!).fontSize) * 0.6;
    const startCol = (inBox.left - box.left + 12) / cellW;
    pendingReply = answer;
    foodLeft = chars.length;
    [...text].forEach((ch, i) => {
      if (!ch.trim()) return;
      spawn({
        x: startCol + (i * charPx) / cellW,
        y: rows + 1,
        vx: (Math.random() - 0.5) * 10,
        vy: -26 - Math.random() * 8,
        text: ch,
        color: LIME,
        life: 6000,
        kind: "food",
        delay: i * 45,
      });
    });
  };

  // Drawing.
  const put = (col: number, row: number, ch: string, color: Rgb, a: number) => {
    if (a < 0.02 || col < 0 || row < 0 || col >= cols || row >= rows) return;
    ctx.fillStyle = rgba(color, a);
    ctx.fillText(ch, col * cellW, row * cellH);
  };

  const drawBackground = (now: number, t: number) => {
    const px = pointer.inside ? pointer.x : -9999;
    const py = pointer.inside ? pointer.y : -9999;
    const torch = lightsOff ? 170 : 150;
    const shockR = (now - shock.start) * 0.6;
    const shockOn = shockR < Math.hypot(W, H);
    for (let r = 0; r < rows; r++) {
      const cy = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cellW;
        const n = hash(c, r);
        const lit = Math.max(
          0,
          1 - Math.hypot(cx - px, (cy - py) * 1.2) / torch,
        );
        let wave = 0;
        if (shockOn) {
          const band = Math.abs(
            Math.hypot(cx - shock.x, (cy - shock.y) * 1.3) - shockR,
          );
          if (band < 40) wave = (1 - band / 40) * Math.max(0, 1 - shockR / 700);
        }
        // The floor: a band of dots below Coco's feet, thinning with depth.
        const depth = r - floorRow;
        let base = 0;
        if (depth >= 1) base = n < 0.5 - depth * 0.08 ? 0.16 - depth * 0.02 : 0;
        else if (depth === 0) base = n < 0.65 ? 0.2 : 0;
        else base = n < 0.045 ? 0.09 + 0.05 * Math.sin(t * 0.6 + n * 30) : 0;
        if (lightsOff) base *= 0.15;
        const level = base + lit * lit * (lightsOff ? 0.75 : 0.45) + wave * 0.8;
        if (level < 0.05) continue;
        const ch =
          depth === 0 && lit < 0.3 && wave < 0.2
            ? "_"
            : level > 0.4 || wave > 0.3
              ? CODE[Math.floor(n * CODE.length)]
              : RAMP[
                  Math.min(
                    RAMP.length - 1,
                    1 + Math.floor(level * (RAMP.length - 1)),
                  )
                ];
        if (ch === " ") continue;
        const color = mix(
          DIM,
          wave > 0.2 ? LIME : LIT,
          Math.min(1, lit * 0.8 + wave),
        );
        put(c, r, ch, color, Math.min(0.75, level));
      }
    }
  };

  const drawCoco = (now: number, t: number) => {
    const hopT = (now - hopStart) / 450;
    let hopAmt = hopT >= 0 && hopT < 1 ? Math.sin(Math.PI * hopT) * hopSize : 0;
    if (targetX !== null)
      hopAmt = Math.max(hopAmt, Math.abs(Math.sin(walkPhase)) * 0.28);
    if (held) hopAmt = 0.75;
    const m = mood(now);
    const blinkCycle = (t * 1000) % 4300;
    const blink =
      blinkCycle < 160 ? 1 - Math.abs((blinkCycle / 160) * 2 - 1) : 0;
    gx = Math.round(x - cc / 2);
    gy = floorRow - Math.round(cr * 0.93) + 1;
    const cells = renderCoco(cc, cr, {
      t,
      lookX,
      lookY,
      blink: m === "sleepy" ? 0 : blink,
      mood: m,
      lightX,
      lightY,
      lean,
      hop: hopAmt,
      sparks: [],
    });
    lastCells = cells;
    const face: number[] = [];
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (!cell || cell.a < 0.03) continue;
      if (cell.kind === "face") {
        face.push(i);
        continue;
      }
      let color: Rgb;
      let a = Math.min(cell.a, 1);
      if (cell.kind === "accent" || cell.kind === "rim") color = LIME;
      else if (cell.kind === "shadow") color = FLOOR;
      else color = mix(SHADE, LIT, cell.light);
      // Torch mode: only the side facing the pointer is lit.
      if (lightsOff && cell.kind !== "accent")
        a *=
          0.08 + 0.92 * Math.pow(cell.light, 2.2) * (pointer.inside ? 1 : 0.25);
      put(gx + (i % cc), gy + Math.floor(i / cc), cell.ch, color, a);
    }
    if (face.length) {
      ctx.save();
      ctx.shadowColor = rgba(LIME, 0.85);
      ctx.shadowBlur = F * 1.1;
      for (const i of face) {
        const cell = cells[i]!;
        ctx.fillStyle = rgba(LIME, 0.45 + cell.a * 0.6);
        ctx.fillRect(
          (gx + (i % cc)) * cellW,
          (gy + Math.floor(i / cc)) * cellH + cellH * 0.06,
          cellW + 0.5,
          cellH * 0.94,
        );
      }
      ctx.restore();
    }
    return hopAmt;
  };

  const drawParticles = (now: number, dt: number, hopAmt: number) => {
    const g = 32; // gravity, rows per second squared
    const target = mouth(hopAmt);
    particles = particles.filter((p) => {
      const age = now - p.born - (p.delay ?? 0);
      if (age < 0) return true;
      if (age > p.life) {
        if (p.kind === "food") foodLeft--;
        return false;
      }
      if (p.kind === "food") {
        // Home in on the mouth.
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.hypot(dx, dy * 2);
        if (d < 1.6) {
          eaten++;
          foodLeft--;
          if (count) count.textContent = `${eaten} chars eaten`;
          if (now - hopStart > 180) hop(0.3);
          return false;
        }
        const speed = 34;
        p.vx += ((dx / d) * speed * 1.5 - p.vx) * 0.12;
        p.vy += ((dy / d) * speed - p.vy) * 0.12;
      } else if (p.kind === "spark" || p.kind === "dust") {
        p.vy += g * dt;
      } else if (p.kind === "heart" || p.kind === "bang") {
        p.vx *= 0.96;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const fade = p.kind === "food" ? 1 : 1 - age / p.life;
      for (let k = 0; k < p.text.length; k++)
        put(Math.round(p.x) + k, Math.round(p.y), p.text[k], p.color, fade);
      return true;
    });
    if (pendingReply && foodLeft <= 0) {
      happyUntil = now + 1500;
      speak(pendingReply);
      pendingReply = null;
    }
  };

  const drawBubble = (now: number) => {
    if (!bubble) return;
    if (now > bubble.until) {
      bubble = null;
      return;
    }
    const shown = reduceMotion
      ? bubble.text
      : bubble.text.slice(0, Math.floor((now - bubble.born) / 30));
    const w = bubble.text.length + 4;
    const right = x + cc * 0.2;
    let left = Math.round(right);
    let onRight = true;
    if (left + w > cols - 1) {
      left = Math.round(x - cc * 0.2 - w);
      onRight = false;
    }
    left = clamp(left, 0, Math.max(0, cols - w));
    const top = Math.max(0, Math.round(headTop() - 5));
    const fade = Math.min(1, (bubble.until - now) / 300);
    const lineColor = mix(DIM, LIT, 0.6);
    // A solid card, so the stage never shows through the words.
    ctx.fillStyle = lightsOff ? "rgba(8,8,10,0.96)" : "rgba(15,15,17,0.96)";
    ctx.fillRect(left * cellW, top * cellH, w * cellW, 3 * cellH);
    put(left, top, "╭" + "─".repeat(w - 2) + "╮", lineColor, 0.8 * fade);
    put(left, top + 1, "│", lineColor, 0.8 * fade);
    put(left + w - 1, top + 1, "│", lineColor, 0.8 * fade);
    put(left + 2, top + 1, shown, LIT, fade);
    put(left, top + 2, "╰" + "─".repeat(w - 2) + "╯", lineColor, 0.8 * fade);
    if (onRight) {
      put(left + 2, top + 3, "/", lineColor, 0.8 * fade);
      put(left + 1, top + 4, "/", lineColor, 0.5 * fade);
    } else {
      put(left + w - 3, top + 3, "\\", lineColor, 0.8 * fade);
      put(left + w - 2, top + 4, "\\", lineColor, 0.5 * fade);
    }
  };

  let lastFrame = 0;
  const start = performance.now();
  const update = (now: number, dt: number) => {
    const t = (now - start) / 1000;
    // Where Coco looks, and where his light comes from.
    const cx = x * cellW;
    const cy = (gy + cr * 0.5) * cellH;
    if (pointer.inside || now - lastPointer < 4000) {
      const dx = pointer.x - cx;
      const dy = pointer.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      lookX += (clamp(dx / (W / 2), -1, 1) - lookX) * 0.2;
      lookY += (clamp(dy / (H / 2), -1, 1) - lookY) * 0.2;
      lightX += (dx / len - lightX) * 0.12;
      lightY += (dy / len - lightY) * 0.12;
    } else {
      lookX += (Math.sin(t * 0.4) * 0.6 - lookX) * 0.05;
      lookY += (Math.sin(t * 0.27) * 0.3 - lookY) * 0.05;
      lightX += (-0.7 - lightX) * 0.03;
      lightY += (-0.7 - lightY) * 0.03;
    }
    // Walking towards a clicked spot.
    let wantLean = lookX * 0.5;
    if (targetX !== null) {
      const dx = targetX - x;
      const dir = Math.sign(dx);
      const step = Math.min(Math.abs(dx), 30 * dt);
      x += dir * step;
      walkPhase += dt * 11;
      wantLean = dir * 0.9;
      if (Math.abs(targetX - x) < 0.5) {
        targetX = null;
        walkPhase = 0;
      }
    }
    if (held) wantLean = clamp(-dragVel * 0.04, -1, 1);
    lean += (wantLean - lean) * 0.18;
    dragVel *= 0.8;
    if (
      baseMood === "idle" &&
      !sleeping &&
      !held &&
      now - lastInteraction > SLEEP_AFTER
    ) {
      sleeping = true;
      speak("zz...", 2000);
    }
    return t;
  };

  const draw = (now: number) => {
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
    lastFrame = now;
    const t = reduceMotion ? 0 : update(now, dt);
    ctx.clearRect(0, 0, W, H);
    ctx.font = font;
    ctx.textBaseline = "top";
    drawBackground(now, t);
    const hopAmt = drawCoco(now, t);
    drawParticles(now, dt, hopAmt);
    drawBubble(now);
  };

  // Pointer: look, light, hover, pet, drag, click, walk.
  const local = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  canvas.addEventListener("pointermove", (e) => {
    const p = local(e);
    const before = pointer;
    pointer = { ...p, inside: true };
    lastPointer = performance.now();
    if (held) {
      const col = p.x / cellW;
      const nx = clamp(col - heldOffset, minX(), maxX());
      dragVel = (nx - x) / 0.033;
      x = nx;
      moved += Math.abs(p.x - downAt.x) + Math.abs(p.y - downAt.y);
      downAt = p;
    } else if (overCoco() && before.inside) {
      // Rubbing him: hearts.
      petDistance += Math.hypot(p.x - before.x, p.y - before.y);
      if (petDistance > 260) {
        petDistance = 0;
        touch();
        happyUntil = performance.now() + 1200;
        hearts++;
        spawn({
          x: x + (Math.random() - 0.5) * cc * 0.4,
          y: headTop() + 2,
          vx: (Math.random() - 0.5) * 4,
          vy: -6,
          text: "♥",
          color: PINK,
          life: 1400,
          kind: "heart",
        });
        if (hearts % 4 === 0) speak("Hehe. That tickles.");
      }
    }
    if (reduceMotion) draw(performance.now());
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = { ...pointer, inside: false };
    petDistance = 0;
    if (reduceMotion) draw(performance.now());
  });
  canvas.addEventListener("pointerdown", (e) => {
    const p = local(e);
    pointer = { ...p, inside: true };
    touch();
    if (overCoco()) {
      held = true;
      heldOffset = p.x / cellW - x;
      downAt = p;
      moved = 0;
      targetX = null;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add("holding");
    } else {
      // Walk to where the stage was clicked.
      const col = clamp(p.x / cellW, minX(), maxX());
      if (reduceMotion) x = col;
      else targetX = col;
      if (Math.random() < 0.3) speak("On my way.", 1400);
    }
    if (reduceMotion) draw(performance.now());
  });
  const release = () => {
    if (!held) return;
    held = false;
    canvas.classList.remove("holding");
    if (moved < 6) clickCoco();
    else {
      hop(0.35);
      dust();
      speak(Math.random() < 0.5 ? "Put me down gently!" : "Nice spot.", 1600);
    }
    if (reduceMotion) draw(performance.now());
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  // Keyboard: arrows walk, space or Enter hops.
  canvas.addEventListener("keydown", (e) => {
    touch();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const dir = e.key === "ArrowLeft" ? -1 : 1;
      const col = clamp((targetX ?? x) + dir * cc * 0.35, minX(), maxX());
      if (reduceMotion) x = col;
      else targetX = col;
    } else if (e.key === " " || e.key === "Enter") clickCoco();
    else return;
    e.preventDefault();
    if (reduceMotion) draw(performance.now());
  });

  // Moods, lights and feeding.
  const setMood = (m: Mood) => {
    baseMood = m;
    sleeping = false;
    guardUntil = 0;
    lastInteraction = performance.now();
    for (const b of moodButtons)
      b.setAttribute("aria-pressed", String(b.dataset.labMood === m));
    if (caption) caption.textContent = CAPTIONS[m];
    if (m === "happy") hop(0.6);
    speak(MOOD_LINES[m]);
  };
  for (const b of moodButtons)
    b.addEventListener("click", () => setMood(b.dataset.labMood as Mood));
  lightsButton?.addEventListener("click", () => {
    lightsOff = !lightsOff;
    touch();
    lightsButton.setAttribute("aria-pressed", String(lightsOff));
    lightsButton.textContent = lightsOff ? "Lights on" : "Lights off";
    lab.classList.toggle("lights-off", lightsOff);
    speak(lightsOff ? "Who turned off the lights?" : "Ah, much better.");
  });
  feed?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!input) return;
    feedText(input.value.slice(0, 60));
    input.value = "";
  });

  // Run while on screen.
  measure();
  const ready = () => {
    measure();
    draw(performance.now());
  };
  document.fonts?.ready.then(ready);
  new ResizeObserver(ready).observe(stage);
  draw(performance.now());
  if (!reduceMotion) {
    let visible = false;
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible)
        lastInteraction = Math.max(lastInteraction, performance.now() - 5000);
    }).observe(stage);
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      if (!visible || document.hidden || now - lastFrame < FRAME_MS) return;
      draw(now);
    };
    requestAnimationFrame(tick);
  }
}
