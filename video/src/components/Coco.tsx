import { useLayoutEffect, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

import {
  type Cell,
  type Mood,
  RESTING_POSE,
  type Spark,
  renderCoco,
} from "../../../src/mascot/coco";
import { C, clamp01, hash } from "../brand";

type Rgb = [number, number, number];
const LIT: Rgb = [236, 236, 234];
const SHADE: Rgb = [96, 114, 150];
const ACCENT = "198,243,107";
const SHADOW = "130,130,138";
const CODE = "{}<>;=()[]/*+#%@";

export type CocoProps = {
  /** Width in characters; height is half. */
  cols?: number;
  fontSize?: number;
  mood?: Mood;
  lookX?: number;
  lookY?: number;
  lean?: number;
  hop?: number;
  sparks?: Spark[];
  /** 0..1: glyphs fly in from the dark and decode into Coco. 1 = assembled. */
  assemble?: number;
  /** 0..1 overall opacity. */
  opacity?: number;
};

function colorOf(cell: Cell): string {
  if (cell.kind === "accent" || cell.kind === "face" || cell.kind === "rim") {
    return ACCENT;
  }
  if (cell.kind === "shadow") return SHADOW;
  return LIT.map((v, i) =>
    Math.round(SHADE[i] + (v - SHADE[i]) * cell.light),
  ).join(",");
}

/** Coco from the app's own renderer, drawn on a canvas for every frame. */
export const Coco: React.FC<CocoProps> = ({
  cols = 48,
  fontSize = 18,
  mood = "idle",
  lookX = 0,
  lookY = 0,
  lean = 0,
  hop = 0,
  sparks = [],
  assemble = 1,
  opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const rows = Math.round(cols / 2);
  const charWidth = fontSize * 0.6;
  const lineHeight = fontSize * 1.2;
  const width = Math.ceil(cols * charWidth);
  const height = Math.ceil(rows * lineHeight);
  const t = frame / fps;

  // Blink every 3.4 s, deterministically.
  const phase = (t + 1.1) % 3.4;
  const blink =
    mood === "sleepy" ? 0 : phase < 0.18 ? 1 - Math.abs(phase / 0.09 - 1) : 0;

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = `600 ${fontSize}px 'Geist Mono', monospace`;
    ctx.textBaseline = "top";

    const cells = renderCoco(cols, rows, {
      ...RESTING_POSE,
      t,
      lookX,
      lookY,
      blink,
      mood,
      lean,
      hop,
      sparks,
      lightX: -0.7 + lookX * 0.6,
      lightY: -0.7 + lookY * 0.3,
    });

    cells.forEach((cell, i) => {
      if (!cell || cell.a < 0.03) return;
      const c = i % cols;
      const r = Math.floor(i / cols);
      let x = c * charWidth;
      let y = r * lineHeight;
      let ch = cell.ch;
      let alpha = Math.min(cell.a, 1) * opacity;

      if (assemble < 1) {
        // Each glyph starts scattered and arrives on its own schedule,
        // flickering through code characters until it lands.
        const delay = hash(i, 3) * 0.55;
        const p = clamp01((assemble - delay) / 0.45);
        const eased = 1 - Math.pow(1 - p, 3);
        const angle = hash(i, 5) * Math.PI * 2;
        const dist = (1 - eased) * (380 + hash(i, 7) * 520);
        x += Math.cos(angle) * dist;
        y += Math.sin(angle) * dist * 0.7;
        alpha *= eased;
        if (p < 1 && hash(i, frame) < 0.7) {
          ch = CODE[Math.floor(hash(i, frame, 2) * CODE.length)];
        }
        if (alpha < 0.02) return;
      }

      // The face is drawn as solid glowing blocks so the eyes read as real
      // cursors: tall runs are eyes, single rows are the underscore mouth.
      if (cell.kind === "face") {
        const above = cells[i - cols]?.kind === "face";
        const below = cells[i + cols]?.kind === "face";
        const barTop = above || below ? 0 : lineHeight * 0.55;
        const barHeight = above || below ? lineHeight + 0.6 : lineHeight * 0.32;
        ctx.shadowColor = C.lime;
        ctx.shadowBlur = fontSize * 1.4;
        ctx.fillStyle = `rgba(${ACCENT},${(Math.min(1, cell.a + 0.25) * opacity * (assemble < 1 ? clamp01(assemble * 1.6 - 0.6) : 1)).toFixed(3)})`;
        ctx.fillRect(
          c * charWidth,
          r * lineHeight + barTop,
          charWidth + 0.6,
          barHeight,
        );
        return;
      }

      const glows = cell.kind === "accent" && cell.ch === "@";
      ctx.shadowColor = glows ? C.lime : "transparent";
      ctx.shadowBlur = glows ? fontSize * 0.9 : 0;
      ctx.fillStyle = `rgba(${colorOf(cell)},${alpha.toFixed(3)})`;
      ctx.fillText(ch, x, y);
    });
  }, [
    assemble,
    blink,
    charWidth,
    cols,
    fontSize,
    frame,
    height,
    hop,
    lean,
    lineHeight,
    lookX,
    lookY,
    mood,
    opacity,
    rows,
    sparks,
    t,
    width,
  ]);

  return <canvas ref={ref} style={{ width, height, display: "block" }} />;
};

/** Where Coco's eyes are, relative to his centre, for matching other layers. */
export function cocoEyes(cols: number, fontSize: number) {
  const width = cols * fontSize * 0.6;
  const height = Math.round(cols / 2) * fontSize * 1.2;
  return {
    dx: 0.21 * (width / 2),
    dy: 0.1 * (height / 2),
    eyeWidth: 0.15 * (width / 2),
    eyeHeight: 0.32 * (height / 2),
  };
}
