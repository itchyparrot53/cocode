/**
 * Coco, the CoCode mascot: a small terminal creature drawn entirely in ASCII.
 *
 * The shape is a signed distance field (negative inside), sampled once per
 * character cell and shaded by density, so Coco can blink, breathe and look
 * around. Its face is a prompt: two block cursors for eyes and an underscore
 * mouth. The antenna tip is the lime "live" light.
 *
 * Pure functions only, so the same renderer drives the React component and
 * the static art in the README and server banner.
 */

/** Pose for one frame. */
export type CocoPose = {
  /** Time in seconds, for breathing and shimmer. */
  t: number;
  /** Where Coco is looking, each axis in -1..1. */
  lookX: number;
  lookY: number;
  /** 0 = eyes open, 1 = closed. */
  blink: number;
};

/** One rendered frame: the body layer and the accent (glow) layer. */
export type CocoFrame = { body: string; glow: string };

export const RESTING_POSE: CocoPose = { t: 0, lookX: 0, lookY: 0, blink: 0 };

/** Body characters from faint to dense. */
const BODY_RAMP = ".:-=+*x%#@$";
const GLOW_CHARS = ".:+*";

type Vec = [number, number];

function len(x: number, y: number) {
  return Math.hypot(x, y);
}

function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}

function roundedBox(px: number, py: number, hx: number, hy: number, r: number) {
  const qx = Math.abs(px) - hx + r;
  const qy = Math.abs(py) - hy + r;
  return (
    len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  );
}

function circle(px: number, py: number, r: number) {
  return len(px, py) - r;
}

function segment(px: number, py: number, a: Vec, b: Vec, r: number) {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const pax = px - a[0];
  const pay = py - a[1];
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return len(pax - bax * h, pay - bay * h) - r;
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

function antennaTip(pose: CocoPose): Vec {
  const sway = Math.sin(pose.t * 1.3) * 0.02;
  return [0.1 + sway, -0.7];
}

/** Distance to Coco's body (including face cut-outs), negative inside. */
function bodyDistance(x: number, y: number, pose: CocoPose) {
  const breathe = 1 + Math.sin(pose.t * 2) * 0.015;
  let d = roundedBox(x, y - 0.16, 0.58, 0.46 * breathe, 0.34);
  // Feet.
  d = smoothMin(d, circle(x - 0.27, y - 0.66, 0.14), 0.1);
  d = smoothMin(d, circle(x + 0.27, y - 0.66, 0.14), 0.1);
  // Antenna stalk.
  const tip = antennaTip(pose);
  d = Math.min(
    d,
    segment(x, y, [0, -0.26], [tip[0] - 0.01, tip[1] + 0.08], 0.032),
  );

  // Face: two block-cursor eyes and an underscore mouth, carved out.
  const ex = pose.lookX * 0.07;
  const ey = pose.lookY * 0.05;
  const eyeHalf = Math.max(0.16 * (1 - pose.blink), 0.018);
  const eyes = Math.min(
    roundedBox(x + 0.21 - ex, y - 0.1 - ey, 0.075, eyeHalf, 0.03),
    roundedBox(x - 0.21 - ex, y - 0.1 - ey, 0.075, eyeHalf, 0.03),
  );
  const mouth = roundedBox(x - ex * 0.6, y - 0.4 - ey * 0.6, 0.12, 0.028, 0.02);
  return Math.max(d, -Math.min(eyes, mouth));
}

/**
 * Renders Coco on a grid of `cols` x `rows` characters. Cells are assumed to
 * be twice as tall as they are wide, so use `cols = 2 * rows` for a square.
 */
export function renderCoco(
  cols: number,
  rows: number,
  pose: CocoPose = RESTING_POSE,
): CocoFrame {
  const body: string[] = [];
  const glow: string[] = [];
  const aspect = (rows * 2) / cols;
  const cell = 2 / cols; // Width of one cell in shape units.
  const tip = antennaTip(pose);
  const tipRadius = 0.085 + Math.sin(pose.t * 3) * 0.012;
  const shimmer = Math.floor(pose.t * 6);

  for (let r = 0; r < rows; r++) {
    let bodyLine = "";
    let glowLine = "";
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) / cols) * 2 - 1;
      const y = (((r + 0.5) / rows) * 2 - 1) * aspect;
      const d = bodyDistance(x, y, pose);
      const tipD = circle(x - tip[0], y - tip[1], tipRadius);

      if (tipD < 0) {
        // The live light.
        bodyLine += " ";
        glowLine += tipD < -0.04 ? "@" : "*";
      } else if (d < 0) {
        // Shade by distance from the edge, lit from the top left.
        const lit = clamp(0.55 - 0.3 * x - 0.3 * y, 0, 1);
        const depth = clamp(-d / 0.18, 0, 1);
        const edge = clamp(-d / (cell * 1.6), 0, 1);
        const grain = (hash(c, r, 0) - 0.5) * 0.1;
        const value = clamp(
          edge * (0.5 + depth * 0.25 + lit * 0.3) + grain,
          0,
          1,
        );
        bodyLine += BODY_RAMP[Math.round(value * (BODY_RAMP.length - 1))];
        glowLine += " ";
      } else {
        // A shimmering halo around the body and the light.
        const halo = Math.min(d, tipD * 1.6);
        const reach = 0.11;
        const chance = halo < reach ? (1 - halo / reach) * 0.32 : 0;
        const roll = hash(c, r, shimmer);
        bodyLine += " ";
        glowLine +=
          roll < chance
            ? GLOW_CHARS[
                Math.floor(hash(c, r, shimmer + 1) * GLOW_CHARS.length)
              ]
            : " ";
      }
    }
    body.push(bodyLine.replace(/\s+$/, ""));
    glow.push(glowLine.replace(/\s+$/, ""));
  }
  return { body: body.join("\n"), glow: glow.join("\n") };
}

/** Merges both layers into plain text, e.g. for a README or terminal. */
export function cocoText(cols: number, rows: number, pose?: CocoPose): string {
  const { body, glow } = renderCoco(cols, rows, pose);
  const bodyLines = body.split("\n");
  const glowLines = glow.split("\n");
  return bodyLines
    .map((line, i) => {
      const g = glowLines[i] ?? "";
      const width = Math.max(line.length, g.length);
      let out = "";
      for (let c = 0; c < width; c++) {
        const b = line[c] ?? " ";
        out += b !== " " ? b : (g[c] ?? " ");
      }
      return out.replace(/\s+$/, "");
    })
    .join("\n");
}
