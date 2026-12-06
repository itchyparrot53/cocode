// fx-25: a soft lime glow that follows the pointer outside the hero (the
// hero has its own light). The film grain is CSS only.
import { $, finePointer } from "./util";

const glow = $(".pointer-glow");
const hero = $(".hero");

if (glow && finePointer) {
  let x = 0;
  let y = 0;
  let queued = false;
  const paint = () => {
    queued = false;
    glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  window.addEventListener(
    "pointermove",
    (e) => {
      x = e.clientX;
      y = e.clientY;
      const inHero =
        !!hero && (e.target as Element | null)?.closest(".hero") === hero;
      glow.classList.toggle("on", !inHero);
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () =>
    glow.classList.remove("on"),
  );
}
