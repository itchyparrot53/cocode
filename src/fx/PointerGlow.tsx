import { useEffect, useRef } from "react";

/**
 * A11: a soft lime glow that follows the pointer (welcome page only), and the
 * page's faint film grain. Hidden on touch screens and over `.no-glow`.
 */
function PointerGlow() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = ref.current;
    if (!glow || !window.matchMedia("(hover: hover)").matches) return;
    let x = 0;
    let y = 0;
    let queued = false;
    const paint = () => {
      queued = false;
      glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const off = (e.target as Element | null)?.closest(".no-glow");
      glow.classList.toggle("on", !off);
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    };
    const onLeave = () => glow.classList.remove("on");
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <div ref={ref} className="pointer-glow" aria-hidden />
      <div className="grain" aria-hidden />
    </>
  );
}

export default PointerGlow;
