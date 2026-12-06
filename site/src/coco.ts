/**
 * Coco for the landing site: the app's own renderer (src/mascot/coco.ts)
 * driving plain canvases, so the site shows exactly the Coco people meet in
 * CoCode. Built into site/assets/coco.js by `make site`.
 *
 * Markup: <canvas data-coco data-cols="48" data-mood="idle" data-interactive>
 * Characters are sized to fit the canvas's parent, up to data-max-font.
 */
import {
  Cell,
  CocoPose,
  Mood,
  RESTING_POSE,
  Spark,
  renderCoco,
} from "../../src/mascot/coco";
import "./field";

type Rgb = [number, number, number];

const LIT: Rgb = [236, 236, 234];
const SHADE: Rgb = [96, 114, 150];
const ACCENT = "198,243,107";
const FLOOR = "130,130,138";
const FRAME_MS = 1000 / 20;
const BURST = "{}<>;=()/*";

function colorOf(cell: Cell): string {
  switch (cell.kind) {
    case "accent":
    case "face":
    case "rim":
      return ACCENT;
    case "shadow":
      return FLOOR;
    default: {
      const t = cell.light;
      return `${(SHADE[0] + (LIT[0] - SHADE[0]) * t) | 0},${(SHADE[1] + (LIT[1] - SHADE[1]) * t) | 0},${(SHADE[2] + (LIT[2] - SHADE[2]) * t) | 0}`;
    }
  }
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function mount(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cols = Number(canvas.dataset.cols) || 44;
  const rows = Math.round(cols / 2);
  // fx-08: the mood is read live, so the corner Coco can change with the page.
  const moodNow = () => (canvas.dataset.mood as Mood) || "idle";
  const interactive = "interactive" in canvas.dataset;
  const maxFont = Number(canvas.dataset.maxFont) || 12;
  const fitTo = canvas.parentElement!;

  let fontSize = maxFont;
  let charWidth = fontSize * 0.6;
  let lineHeight = fontSize * 1.2;

  const size = () => {
    // Fit the characters to the container, never above maxFont.
    const available = fitTo.clientWidth || cols * maxFont * 0.6;
    fontSize = Math.max(5, Math.min(maxFont, available / (cols * 0.6)));
    lineHeight = fontSize * 1.2;
    ctx.font = `600 ${fontSize}px "Geist Mono", ui-monospace, monospace`;
    charWidth = ctx.measureText("M").width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.ceil(cols * charWidth);
    const height = Math.ceil(rows * lineHeight);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `600 ${fontSize}px "Geist Mono", ui-monospace, monospace`;
    ctx.textBaseline = "top";
  };

  const draw = (pose: CocoPose) => {
    const cells = renderCoco(cols, rows, pose);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const face: number[] = [];
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (!cell || cell.a < 0.03) continue;
      if (cell.kind === "face") {
        face.push(i);
        continue;
      }
      ctx.fillStyle = `rgba(${colorOf(cell)},${Math.min(cell.a, 1).toFixed(3)})`;
      ctx.fillText(
        cell.ch,
        (i % cols) * charWidth,
        Math.floor(i / cols) * lineHeight,
      );
    }
    // The face is the brightest thing on screen: solid glowing cursor blocks,
    // as in the explainer video, rather than thin glyphs.
    if (face.length) {
      ctx.save();
      ctx.shadowColor = `rgba(${ACCENT},0.8)`;
      ctx.shadowBlur = fontSize * 0.9;
      for (const i of face) {
        const cell = cells[i]!;
        ctx.fillStyle = `rgba(${ACCENT},${Math.min(0.45 + cell.a * 0.6, 1).toFixed(3)})`;
        ctx.fillRect(
          (i % cols) * charWidth,
          Math.floor(i / cols) * lineHeight + lineHeight * 0.06,
          charWidth + 0.5,
          lineHeight * 0.94,
        );
      }
      ctx.restore();
    }
  };

  const still = () => draw({ ...RESTING_POSE, mood: moodNow() });
  let lastPose: CocoPose = { ...RESTING_POSE, mood: moodNow() };

  size();
  still();
  document.fonts?.ready.then(() => {
    size();
    draw(lastPose);
  });
  new ResizeObserver(() => {
    size();
    draw(lastPose);
  }).observe(fitTo);

  if (reduceMotion.matches) return;

  let targetX = 0;
  let targetY = 0;
  let lookX = 0;
  let lookY = 0;
  let lightX = RESTING_POSE.lightX;
  let lightY = RESTING_POSE.lightY;
  let lastPointer = -Infinity;
  let hovering = false;
  let happyUntil = 0;
  let hopStart = -Infinity;
  let sparks: (Spark & { vx: number; vy: number; born: number })[] = [];
  // Each Coco starts at a different point in his idle loop.
  const phase = Math.random() * 20;

  if (interactive) {
    window.addEventListener(
      "pointermove",
      (event) => {
        const rect = canvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        targetX = Math.max(
          -1,
          Math.min(1, (event.clientX - cx) / (window.innerWidth / 2)),
        );
        targetY = Math.max(
          -1,
          Math.min(1, (event.clientY - cy) / (window.innerHeight / 2)),
        );
        hovering =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        lastPointer = performance.now();
      },
      { passive: true },
    );
    const hop = () => {
      const now = performance.now();
      hopStart = now;
      happyUntil = now + 1400;
      // Lets the background field send a shockwave out from Coco.
      canvas.dispatchEvent(new CustomEvent("coco:hop", { bubbles: true }));
      for (let k = 0; k < 9; k++) {
        const angle = -Math.PI / 2 + (k - 4) * 0.28;
        sparks.push({
          x: 0,
          y: -0.3,
          vx: Math.cos(angle) * (0.7 + Math.random() * 0.4),
          vy: Math.sin(angle) * (1.1 + Math.random() * 0.4),
          ch: BURST[Math.floor(Math.random() * BURST.length)],
          a: 1,
          born: now,
        });
      }
    };
    canvas.addEventListener("click", hop);
    // fx-08 and fx-20: other parts of the page can make Coco hop.
    canvas.addEventListener("coco:cheer", hop);
    canvas.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        hop();
      }
    });
  }

  let nextBlink = performance.now() + 1500 + Math.random() * 2000;
  let blinkStart = -Infinity;
  let doubleBlink = false;
  let visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(canvas);

  let lastFrame = 0;
  const start = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (!visible || document.hidden || now - lastFrame < FRAME_MS) return;
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    const t = (now - start) / 1000 + phase;

    if (now - lastPointer > 4000) {
      targetX = Math.sin(t * 0.4) * 0.6;
      targetY = Math.sin(t * 0.27) * 0.3;
      hovering = false;
    }
    lookX += (targetX - lookX) * 0.2;
    lookY += (targetY - lookY) * 0.2;
    lightX += (Math.max(-1, Math.min(1, targetX * 1.4)) - lightX) * 0.08;
    lightY += (Math.max(-1, Math.min(1, targetY * 1.4 - 0.4)) - lightY) * 0.08;

    if (now >= nextBlink) {
      blinkStart = now;
      doubleBlink = Math.random() < 0.25;
      nextBlink = now + 2500 + Math.random() * 3500;
    }
    const since = now - blinkStart;
    const blink =
      since < (doubleBlink ? 420 : 180)
        ? 1 - Math.abs(((since % 180) / 180) * 2 - 1)
        : 0;

    const hopT = (now - hopStart) / 450;
    const hop = hopT >= 0 && hopT < 1 ? Math.sin(Math.PI * hopT) : 0;

    sparks = sparks.filter((s) => now - s.born < 1100);
    for (const s of sparks) {
      s.vy += 2.2 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.a = 1 - (now - s.born) / 1100;
    }

    const mood = moodNow();
    const current: Mood =
      mood === "idle" && (hovering || now < happyUntil) ? "happy" : mood;
    lastPose = {
      t,
      lookX,
      lookY,
      blink: current === "sleepy" ? 0 : blink,
      mood: current,
      lightX,
      lightY,
      lean: interactive ? lookX * 0.6 : 0,
      hop,
      sparks,
    };
    draw(lastPose);
  };
  requestAnimationFrame(tick);
}

document
  .querySelectorAll<HTMLCanvasElement>("canvas[data-coco]")
  .forEach(mount);
