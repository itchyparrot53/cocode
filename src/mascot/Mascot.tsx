import { Box, BoxProps, useColorMode } from "@chakra-ui/react";
import { useEffect, useRef } from "react";

import { Cell, CocoPose, Mood, RESTING_POSE, Spark, renderCoco } from "./coco";

type Rgb = [number, number, number];

/** Colours per theme: body runs from shadow to lit; accents are lime. */
const PALETTES: Record<
  "light" | "dark",
  { lit: Rgb; shade: Rgb; accent: Rgb; shadow: Rgb }
> = {
  dark: {
    lit: [236, 236, 234],
    shade: [96, 114, 150],
    accent: [198, 243, 107],
    shadow: [130, 130, 138],
  },
  light: {
    lit: [92, 96, 110],
    shade: [23, 23, 27],
    accent: [110, 160, 30],
    shadow: [120, 120, 128],
  },
};

const FRAME_MS = 1000 / 20;
const BURST = "{}<>;=()/*";

type MascotProps = Omit<BoxProps, "fontSize"> & {
  /** Width in characters; height is half of this. */
  cols?: number;
  /** Character size in pixels. */
  fontSize?: number;
  mood?: Mood;
  /** Follow the pointer, react to hover, and hop when clicked. */
  interactive?: boolean;
  /** Change this number to make Coco hop (B5: someone joined, a share). */
  hopKey?: number;
  /** Called when Coco hops, so a field behind him can send a shockwave (A2). */
  onHop?: () => void;
};

function mix(a: Rgb, b: Rgb, t: number): string {
  return `${(a[0] + (b[0] - a[0]) * t) | 0},${(a[1] + (b[1] - a[1]) * t) | 0},${(a[2] + (b[2] - a[2]) * t) | 0}`;
}

function colorOf(cell: Cell, palette: (typeof PALETTES)["dark"]): string {
  switch (cell.kind) {
    case "accent":
    case "face":
    case "rim":
      return mix(palette.accent, palette.accent, 0);
    case "shadow":
      return mix(palette.shadow, palette.shadow, 0);
    default:
      return mix(palette.shade, palette.lit, cell.light);
  }
}

/**
 * Coco, animated on a canvas so each character can have its own colour and
 * opacity. Breathes, blinks, follows the light and the pointer, and hops
 * when clicked. Shows a still frame for people who prefer reduced motion.
 */
function Mascot({
  cols = 44,
  fontSize = 11,
  mood = "idle",
  interactive = true,
  hopKey,
  onHop,
  ...props
}: MascotProps) {
  const rows = Math.round(cols / 2);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { colorMode } = useColorMode();
  const palette = useRef(PALETTES.dark);
  palette.current = PALETTES[colorMode === "light" ? "light" : "dark"];
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const onHopRef = useRef(onHop);
  onHopRef.current = onHop;
  const hopRef = useRef<() => void>();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const font = `600 ${fontSize}px "Geist Mono Variable", ui-monospace, monospace`;
    const lineHeight = fontSize * 1.2;
    let charWidth = fontSize * 0.6;

    const size = () => {
      ctx.font = font;
      charWidth = ctx.measureText("M").width;
      const dpr = window.devicePixelRatio || 1;
      const width = Math.ceil(cols * charWidth);
      const height = Math.ceil(rows * lineHeight);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = font;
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
        ctx.fillStyle = `rgba(${colorOf(cell, palette.current)},${Math.min(cell.a, 1).toFixed(3)})`;
        ctx.fillText(
          cell.ch,
          (i % cols) * charWidth,
          Math.floor(i / cols) * lineHeight,
        );
      }
      // A3: the face is the brightest thing on screen: solid glowing cursor
      // blocks, as on the website and in the explainer video.
      if (face.length) {
        const accent = palette.current.accent.join(",");
        ctx.save();
        ctx.shadowColor = `rgba(${accent},0.8)`;
        ctx.shadowBlur = fontSize * 0.9;
        for (const i of face) {
          const cell = cells[i]!;
          ctx.fillStyle = `rgba(${accent},${Math.min(0.45 + cell.a * 0.6, 1).toFixed(3)})`;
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

    size();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) {
      draw({ ...RESTING_POSE, mood: moodRef.current });
      document.fonts?.ready.then(() => {
        size();
        draw({ ...RESTING_POSE, mood: moodRef.current });
      });
      return;
    }
    document.fonts?.ready.then(size);

    // Pointer position relative to Coco, in -1..1, eased towards each frame.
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

    const onPointer = (event: PointerEvent) => {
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
    };
    const onClick = () => {
      const now = performance.now();
      onHopRef.current?.();
      hopStart = now;
      happyUntil = now + 1400;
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
    hopRef.current = onClick;
    if (interactive) {
      window.addEventListener("pointermove", onPointer);
      canvas.addEventListener("click", onClick);
    }

    let nextBlink = performance.now() + 1500;
    let blinkStart = -Infinity;
    let doubleBlink = false;

    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(canvas);

    let frameId = 0;
    let lastFrame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frameId = requestAnimationFrame(tick);
      if (!visible || document.hidden || now - lastFrame < FRAME_MS) return;
      const dt = Math.min((now - lastFrame) / 1000, 0.1);
      lastFrame = now;
      const t = (now - start) / 1000;

      // Idle: look around slowly, with the light drifting too.
      if (now - lastPointer > 4000) {
        targetX = Math.sin(t * 0.4) * 0.6;
        targetY = Math.sin(t * 0.27) * 0.3;
        hovering = false;
      }
      lookX += (targetX - lookX) * 0.2;
      lookY += (targetY - lookY) * 0.2;
      lightX += (Math.max(-1, Math.min(1, targetX * 1.4)) - lightX) * 0.08;
      lightY +=
        (Math.max(-1, Math.min(1, targetY * 1.4 - 0.4)) - lightY) * 0.08;

      if (now >= nextBlink) {
        blinkStart = now;
        doubleBlink = Math.random() < 0.25;
        nextBlink = now + 2500 + Math.random() * 3500;
      }
      const since = now - blinkStart;
      let blink = 0;
      if (since < (doubleBlink ? 420 : 180)) {
        blink = 1 - Math.abs(((since % 180) / 180) * 2 - 1);
      }

      const hopT = (now - hopStart) / 450;
      const hop = hopT >= 0 && hopT < 1 ? Math.sin(Math.PI * hopT) : 0;

      sparks = sparks.filter((s) => now - s.born < 1100);
      for (const s of sparks) {
        s.vy += 2.2 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.a = 1 - (now - s.born) / 1100;
      }

      const base = moodRef.current;
      const currentMood: Mood =
        base === "idle" && (hovering || now < happyUntil) ? "happy" : base;

      draw({
        t,
        lookX,
        lookY,
        blink: currentMood === "sleepy" ? 0 : blink,
        mood: currentMood,
        lightX,
        lightY,
        lean: interactive ? lookX * 0.6 : 0,
        hop,
        sparks,
      });
    };
    draw({ ...RESTING_POSE, mood: moodRef.current });
    frameId = requestAnimationFrame(tick);

    return () => {
      hopRef.current = undefined;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("click", onClick);
    };
  }, [cols, rows, fontSize, interactive]);

  // Hop when hopKey changes (not on first render).
  const firstHop = useRef(true);
  useEffect(() => {
    if (firstHop.current) {
      firstHop.current = false;
      return;
    }
    if (hopKey !== undefined) hopRef.current?.();
  }, [hopKey]);

  return (
    <Box display="flex" justifyContent="center" {...props}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Coco, the CoCode mascot"
        data-coco
        style={{ cursor: interactive ? "pointer" : undefined }}
      />
    </Box>
  );
}

export default Mascot;
