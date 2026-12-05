/**
 * Coco, the CoCode mascot: a small terminal creature drawn entirely in text.
 *
 * The shape is a signed distance field (negative inside), sampled per
 * character cell. Each cell gets a character, a kind (body, accent, shadow)
 * and an opacity, so the renderer can shade Coco with colour and
 * transparency. Coco's face is a prompt: two block-cursor eyes and an
 * underscore mouth. The antenna tip is the lime "live" light.
 *
 * Pure functions only, so the same renderer drives the animated canvas and
 * the static art in the README and server banner.
 */

/** Coco's expression. */
export type Mood = "idle" | "happy" | "sleepy" | "guard";

/** A loose glyph drawn on top, e.g. the code burst when Coco is clicked. */
export type Spark = { x: number; y: number; ch: string; a: number };

/** Pose for one frame. */
export type CocoPose = {
  /** Time in seconds, for breathing and shimmer. */
  t: number;
  /** Where Coco is looking, each axis in -1..1. */
  lookX: number;
  lookY: number;
  /** 0 = eyes open, 1 = closed. */
  blink: number;
  mood: Mood;
  /** Direction the key light comes from, each axis in -1..1. */
  lightX: number;
  lightY: number;
  /** Lean towards the pointer, -1..1. */
  lean: number;
  /** Hop height, 0..1. */
  hop: number;
  sparks: Spark[];
};

/** What a cell depicts, which decides its colour. */
export type CellKind = "body" | "rim" | "face" | "accent" | "shadow";

/** One rendered cell. `light` is 0 (in shadow) to 1 (fully lit). */
export type Cell = { ch: string; kind: CellKind; light: number; a: number };

export const RESTING_POSE: CocoPose = {
  t: 0,
  lookX: 0,
  lookY: 0,
  blink: 0,
  mood: "idle",
  lightX: -0.7,
  lightY: -0.7,
  lean: 0,
  hop: 0,
  sparks: [],
};

/** Characters by density, with code glyphs for the mid-tones. */
const EDGE = ".:-=";
const CODE = "{}<>;=()[]/*+";
const CORE = "x%#@$";

type Vec = [number, number];

const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

function roundedBox(px: number, py: number, hx: number, hy: number, r: number) {
  const qx = Math.abs(px) - hx + r;
  const qy = Math.abs(py) - hy + r;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  );
}

function circle(px: number, py: number, r: number) {
  return Math.hypot(px, py) - r;
}

function segment(px: number, py: number, a: Vec, b: Vec, r: number) {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const pax = px - a[0];
  const pay = py - a[1];
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

/** Smooth union, so the feet melt into the body. */
function smoothMin(a: number, b: number, k: number) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
}

/** Deterministic per-cell noise in 0..1. */
function hash(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Maps a point into Coco's own frame, applying the hop and lean. */
function local(x: number, y: number, pose: CocoPose): Vec {
  const lift = pose.hop * 0.16;
  const ly = y + lift;
  // Lean from the feet: the higher the point, the further it shifts.
  const lx = x - pose.lean * 0.1 * (0.8 - ly);
  return [lx, ly];
}

function antennaTip(pose: CocoPose): Vec {
  const sway = Math.sin(pose.t * 1.3) * 0.02 + pose.lean * 0.04;
  return [0.1 + sway, -0.7];
}

/** Distance to Coco's face features (eyes and mouth), negative inside. */
function faceDistance(x: number, y: number, pose: CocoPose) {
  const ex = pose.lookX * 0.07;
  const ey = pose.lookY * 0.05;
  let eyes: number;
  if (pose.mood === "happy") {
    // ^ ^ : two little chevrons.
    const chevron = (cx: number) =>
      Math.min(
        segment(x, y, [cx - 0.08, 0.15 + ey], [cx, 0.05 + ey], 0.025),
        segment(x, y, [cx, 0.05 + ey], [cx + 0.08, 0.15 + ey], 0.025),
      );
    eyes = Math.min(chevron(-0.21 + ex), chevron(0.21 + ex));
  } else {
    const open =
      pose.mood === "sleepy" ? 0.06 : pose.mood === "guard" ? 0.55 : 1;
    const half = Math.max(0.16 * open * (1 - pose.blink), 0.018);
    eyes = Math.min(
      roundedBox(x + 0.21 - ex, y - 0.1 - ey, 0.075, half, 0.03),
      roundedBox(x - 0.21 - ex, y - 0.1 - ey, 0.075, half, 0.03),
    );
  }
  const mouthWidth = pose.mood === "happy" ? 0.16 : 0.12;
  const mouth = roundedBox(
    x - ex * 0.6,
    y - 0.4 - ey * 0.6,
    mouthWidth,
    0.028,
    0.02,
  );
  return Math.min(eyes, mouth);
}

/** Distance to Coco's solid shape, ignoring the face, negative inside. */
function shapeDistance(x: number, y: number, pose: CocoPose) {
  const breatheRate = pose.mood === "sleepy" ? 0.9 : 2;
  const breathe = 1 + Math.sin(pose.t * breatheRate) * 0.015;
  const squash = 1 - pose.hop * 0.05;
  let d = roundedBox(x, y - 0.16, 0.58, 0.46 * breathe * squash, 0.34);
  d = smoothMin(d, circle(x - 0.27, y - 0.66, 0.14), 0.1);
  d = smoothMin(d, circle(x + 0.27, y - 0.66, 0.14), 0.1);
  const tip = antennaTip(pose);
  d = Math.min(
    d,
    segment(x, y, [0, -0.26], [tip[0] - 0.01, tip[1] + 0.08], 0.032),
  );
  return d;
}

/** Distance to Coco's body with the face carved out, negative inside. */
function bodyDistance(x: number, y: number, pose: CocoPose) {
  return Math.max(shapeDistance(x, y, pose), -faceDistance(x, y, pose));
}

/**
 * Renders Coco on a grid of `cols` x `rows` characters, row by row. Cells are
 * assumed to be about twice as tall as wide, so use `cols = 2 * rows`.
 */
export function renderCoco(
  cols: number,
  rows: number,
  pose: CocoPose = RESTING_POSE,
): (Cell | null)[] {
  const cells: (Cell | null)[] = new Array(cols * rows).fill(null);
  const aspect = (rows * 2) / cols;
  const cell = 2 / cols;
  const shimmer = Math.floor(pose.t * 6);
  const tip = antennaTip(pose);
  const pulse = pose.mood === "sleepy" ? 0.004 : 0.012;
  const tipRadius = 0.085 + Math.sin(pose.t * 3) * pulse;
  const lightLength = Math.hypot(pose.lightX, pose.lightY) || 1;
  const lx = pose.lightX / lightLength;
  const ly = pose.lightY / lightLength;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = ((c + 0.5) / cols) * 2 - 1;
      const wy = (((r + 0.5) / rows) * 2 - 1) * aspect;
      const [x, y] = local(wx, wy, pose);
      // Two samples per (tall) cell smooth the silhouette.
      const [, yTop] = local(wx, wy - cell * 0.45, pose);
      const [, yBottom] = local(wx, wy + cell * 0.45, pose);
      const d = bodyDistance(x, y, pose);
      const coverage =
        ((bodyDistance(x, yTop, pose) < 0 ? 1 : 0) +
          (bodyDistance(x, yBottom, pose) < 0 ? 1 : 0) +
          (d < 0 ? 2 : 0)) /
        4;
      const tipD = circle(x - tip[0], y - tip[1], tipRadius);
      const i = r * cols + c;

      if (tipD < 0) {
        cells[i] = {
          ch: tipD < -0.04 ? "@" : "*",
          kind: "accent",
          light: 1,
          a: 1,
        };
        continue;
      }

      if (faceDistance(x, y, pose) < 0 && shapeDistance(x, y, pose) < 0) {
        {
          // Glowing cursor eyes and mouth.
          const glow = pose.mood === "sleepy" ? 0.35 : 0.7;
          cells[i] = {
            ch: "#",
            kind: "face",
            light: 1,
            a: glow + Math.sin(pose.t * 4) * 0.2,
          };
          continue;
        }
      }

      if (coverage > 0 && d < cell) {
        // Light from the pointer's side, deeper inside is denser.
        const light = clamp(0.55 + 0.5 * (x * lx + y * ly), 0, 1);
        const depth = clamp(-d / 0.2, 0, 1);
        const edge = clamp(-d / (cell * 1.6), 0, 1);
        const grain = (hash(c, r, 0) - 0.5) * 0.1;
        const value = clamp(
          edge * (0.4 + depth * 0.35 + light * 0.3) + grain,
          0,
          1,
        );
        const rim = -d < cell * 1.05 && light > 0.75;
        let ch: string;
        if (value < 0.3) ch = EDGE[Math.floor(hash(c, r, 1) * EDGE.length)];
        else if (value < 0.68)
          ch = CODE[Math.floor(hash(c, r, 2) * CODE.length)];
        else
          ch = CORE[Math.min(CORE.length - 1, Math.floor((value - 0.68) * 16))];
        cells[i] = {
          ch,
          kind: rim ? "rim" : "body",
          light,
          a: rim
            ? 0.95
            : Math.max(coverage, 0.35) *
              (0.5 + 0.5 * edge * (0.5 + 0.5 * light)),
        };
        continue;
      }

      // Bloom around the live light.
      if (tipD < 0.26) {
        const k = 1 - tipD / 0.26;
        if (hash(c, r, shimmer) < k * 0.8) {
          cells[i] = {
            ch: ".:*"[Math.floor(hash(c, r, 3) * 3)],
            kind: "accent",
            light: 1,
            a: k * k * 0.7,
          };
        }
        continue;
      }

      // Shimmering halo.
      if (d < 0.1 && hash(c, r, shimmer) < (1 - d / 0.1) * 0.28) {
        cells[i] = {
          ch: ".:+"[Math.floor(hash(c, r, 4) * 3)],
          kind: "accent",
          light: 1,
          a: 0.5 * (1 - d / 0.1),
        };
        continue;
      }

      // Soft floor shadow, which shrinks as Coco hops.
      const sx = wx / (0.55 * (1 - pose.hop * 0.3));
      const sy = (wy - 0.86) / 0.08;
      const shadow = Math.hypot(sx, sy) - 1;
      if (shadow < 0) {
        cells[i] = {
          ch: shadow < -0.5 ? ":" : ".",
          kind: "shadow",
          light: 0,
          a: (0.18 + 0.22 * -shadow) * (1 - pose.hop * 0.5),
        };
      }
    }
  }

  // Sleepy z's drifting up from the head.
  const sparks = [...pose.sparks];
  if (pose.mood === "sleepy") {
    for (let k = 0; k < 3; k++) {
      const phase = (pose.t * 0.25 + k / 3) % 1;
      sparks.push({
        x: 0.45 + phase * 0.35,
        y: -0.35 - phase * 0.5,
        ch: phase < 0.5 ? "z" : "Z",
        a: Math.sin(Math.PI * phase),
      });
    }
  }

  for (const spark of sparks) {
    const c = Math.round(((spark.x + 1) / 2) * cols - 0.5);
    const r = Math.round(((spark.y / aspect + 1) / 2) * rows - 0.5);
    if (c >= 0 && c < cols && r >= 0 && r < rows && spark.a > 0.05) {
      cells[r * cols + c] = {
        ch: spark.ch,
        kind: "accent",
        light: 1,
        a: spark.a,
      };
    }
  }
  return cells;
}

/** Renders Coco as plain text, e.g. for a README or terminal. */
export function cocoText(
  cols: number,
  rows: number,
  pose: CocoPose = RESTING_POSE,
): string {
  const cells = renderCoco(cols, rows, pose);
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const cell = cells[r * cols + c];
      // Leave the eyes and mouth open in plain text.
      line += cell && cell.a > 0.2 && cell.kind !== "face" ? cell.ch : " ";
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join("\n");
}
