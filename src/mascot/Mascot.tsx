import { Box, BoxProps, useColorModeValue } from "@chakra-ui/react";
import { useEffect, useRef } from "react";

import { CocoPose, RESTING_POSE, renderCoco } from "./coco";

type MascotProps = BoxProps & {
  /** Width in characters; height is half of this. */
  cols?: number;
  /** Whether Coco's eyes follow the pointer. */
  followPointer?: boolean;
};

const FRAME_MS = 1000 / 15;

/**
 * Coco, animated: breathes, blinks, shimmers, and watches the pointer. Falls
 * back to a still frame for people who prefer reduced motion.
 */
function Mascot({ cols = 48, followPointer = true, ...props }: MascotProps) {
  const rows = Math.round(cols / 2);
  const root = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLPreElement>(null);
  const glowRef = useRef<HTMLPreElement>(null);
  const glowColor = useColorModeValue("lime.600", "lime.400");

  useEffect(() => {
    const draw = (pose: CocoPose) => {
      const frame = renderCoco(cols, rows, pose);
      if (bodyRef.current) bodyRef.current.textContent = frame.body;
      if (glowRef.current) glowRef.current.textContent = frame.glow;
    };

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) {
      draw(RESTING_POSE);
      return;
    }

    // Pointer target in -1..1 relative to Coco, eased towards each frame.
    let targetX = 0;
    let targetY = 0;
    let lookX = 0;
    let lookY = 0;
    let lastPointer = -Infinity;
    const onPointer = (event: PointerEvent) => {
      const rect = root.current?.getBoundingClientRect();
      if (!rect) return;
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
      lastPointer = performance.now();
    };
    if (followPointer) window.addEventListener("pointermove", onPointer);

    // Blink every few seconds, sometimes twice.
    let nextBlink = performance.now() + 1500;
    let blinkStart = -Infinity;
    let doubleBlink = false;

    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    if (root.current) observer.observe(root.current);

    let frameId = 0;
    let lastFrame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frameId = requestAnimationFrame(tick);
      if (!visible || document.hidden || now - lastFrame < FRAME_MS) return;
      lastFrame = now;
      const t = (now - start) / 1000;

      // When the pointer is idle, look around slowly.
      if (now - lastPointer > 4000) {
        targetX = Math.sin(t * 0.4) * 0.6;
        targetY = Math.sin(t * 0.27) * 0.3;
      }
      lookX += (targetX - lookX) * 0.2;
      lookY += (targetY - lookY) * 0.2;

      if (now >= nextBlink) {
        blinkStart = now;
        doubleBlink = Math.random() < 0.25;
        nextBlink = now + 2500 + Math.random() * 3500;
      }
      const since = now - blinkStart;
      const duration = doubleBlink ? 420 : 180;
      let blink = 0;
      if (since < duration) {
        const phase = (since % 180) / 180;
        blink = 1 - Math.abs(phase * 2 - 1);
      }

      draw({ t, lookX, lookY, blink });
    };
    draw(RESTING_POSE);
    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
    };
  }, [cols, rows, followPointer]);

  const layer = {
    m: 0,
    fontFamily: "mono",
    lineHeight: 1.2,
    whiteSpace: "pre",
  } as const;

  return (
    <Box
      ref={root}
      position="relative"
      role="img"
      aria-label="Coco, the CoCode mascot"
      userSelect="none"
      {...props}
    >
      <Box as="pre" ref={bodyRef} aria-hidden color="fg" {...layer} />
      {/* Accent layer: the live light and the shimmering halo. */}
      <Box
        as="pre"
        ref={glowRef}
        aria-hidden
        color={glowColor}
        position="absolute"
        inset={0}
        {...layer}
      />
    </Box>
  );
}

export default Mascot;
