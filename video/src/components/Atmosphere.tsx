import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";

import { C } from "../brand";

/** Charcoal canvas, a soft lime glow from below, and a vignette. */
export const Backdrop: React.FC<{ glow?: number }> = ({ glow = 1 }) => (
  <AbsoluteFill style={{ backgroundColor: C.canvas }}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(60% 45% at 50% 108%, rgba(198,243,107,${0.16 * glow}), transparent 70%)`,
      }}
    />
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(5,5,7,0.65))",
      }}
    />
  </AbsoluteFill>
);

/** Film grain, regenerated every frame from a seed so renders are identical. */
export const Grain: React.FC<{ strength?: number }> = ({ strength = 0.05 }) => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  // GIF previews skip grain: changing every pixel every frame bloats them.
  const off = Boolean((getInputProps() as { noGrain?: boolean }).noGrain);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || off) return;
    const w = (canvas.width = 480);
    const h = (canvas.height = 270);
    const image = ctx.createImageData(w, h);
    let seed = (frame + 1) * 9301;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const v = (seed >> 16) & 255;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }, [frame, off]);
  if (off) return null;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        mixBlendMode: "overlay",
        opacity: strength,
      }}
    >
      <canvas ref={ref} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};
