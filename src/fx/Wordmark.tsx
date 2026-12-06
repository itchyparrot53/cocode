import { Box, useColorMode } from "@chakra-ui/react";
import { useEffect, useRef } from "react";

const RAMP = " .:-=+*#%@";
const CODE = "{}<>;=()[]/*#$%&";

/**
 * A11: "CoCode" across the footer in glyphs, as on the website: density from
 * the letterforms, a slow lime sweep, and the pointer as a light.
 */
function Wordmark() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { colorMode } = useColorMode();
  const dark = useRef(true);
  dark.current = colorMode !== "light";
  const redraw = useRef<() => void>();
  useEffect(() => redraw.current?.(), [colorMode]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let cols = 0;
    let rows = 0;
    let cellW = 0;
    let cellH = 0;
    let font = "";
    let density = new Float32Array(0);
    let pointerX = -9999;
    let pointerY = -9999;
    let t = 2.5;

    const hash = (i: number) => {
      let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
      h ^= h >>> 13;
      return ((Math.imul(h, 0xc2b2ae35) ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    const measure = () => {
      const width = canvas.clientWidth;
      if (!width) return;
      const size = Math.min(10, Math.max(6, width / 150));
      font = `600 ${size}px "Geist Mono Variable", ui-monospace, monospace`;
      ctx.font = font;
      cellW = ctx.measureText("M").width;
      cellH = size * 1.18;
      cols = Math.floor(width / cellW);
      const S = 4;
      const off = document.createElement("canvas");
      const o = off.getContext("2d")!;
      const word = `700 100px "Geist Variable", ui-sans-serif, sans-serif`;
      o.font = word;
      const m = o.measureText("CoCode");
      const textH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const scale = (cols * S * 0.995) / m.width;
      const squash = cellW / cellH;
      rows = Math.ceil((textH * scale * squash) / S) + 1;
      off.width = cols * S;
      off.height = rows * S;
      o.font = word;
      o.fillStyle = "#fff";
      o.setTransform(
        scale,
        0,
        0,
        scale * squash,
        (cols * S - m.width * scale) / 2,
        S * 0.5,
      );
      o.fillText("CoCode", 0, m.actualBoundingBoxAscent);
      const data = o.getImageData(0, 0, off.width, off.height).data;
      density = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          let sum = 0;
          for (let y = 0; y < S; y++)
            for (let x = 0; x < S; x++)
              sum += data[((r * S + y) * off.width + c * S + x) * 4 + 3];
          density[r * cols + c] = sum / (S * S * 255);
        }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(rows * cellH * dpr);
      canvas.style.height = `${rows * cellH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = font;
      ctx.textBaseline = "top";
      const isDark = dark.current;
      const base = isDark ? [104, 104, 114] : [150, 150, 158];
      const lime = isDark ? [198, 243, 107] : [99, 134, 31];
      const sweep = ((t * 0.16) % 1.6) * (cols + rows * 2) - rows;
      for (let r = 0; r < rows; r++)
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
          const col = base.map((b, j) => (b + (lime[j] - b) * k) | 0);
          const a =
            (0.26 + d * 0.42 + flicker * 0.08) * (1 - k) + (0.55 + k * 0.4) * k;
          ctx.fillStyle = `rgba(${col.join(",")},${Math.min(1, a).toFixed(3)})`;
          ctx.fillText(glyph, x, y);
        }
    };

    const ready = () => {
      measure();
      draw();
    };
    redraw.current = draw;
    document.fonts?.ready.then(ready);
    const resize = new ResizeObserver(ready);
    resize.observe(canvas.parentElement!);
    if (reduceMotion) return () => resize.disconnect();

    const onPointer = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointerX = e.clientX - box.left;
      pointerY = e.clientY - box.top;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(canvas);
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!visible || document.hidden || now - last < 50) return;
      last = now;
      t = (now - start) / 1000;
      draw();
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <Box aria-hidden>
      <canvas ref={ref} style={{ width: "100%", display: "block" }} />
    </Box>
  );
}

export default Wordmark;
