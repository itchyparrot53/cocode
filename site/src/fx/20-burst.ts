// fx-20: copying a command sends a burst of code glyphs from the button and
// tells the corner Coco (fx-08), who hops.
import { reduceMotion } from "./util";

const GLYPHS = "{}<>;=()/*#$";

export function burst(x: number, y: number) {
  if (reduceMotion) return;
  for (let i = 0; i < 12; i++) {
    const el = document.createElement("span");
    el.className = "burst";
    el.setAttribute("aria-hidden", "true");
    el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.append(el);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
    const dist = 36 + Math.random() * 50;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    el.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.6)", opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`,
          opacity: 0.9,
          offset: 0.6,
        },
        {
          transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 26}px)) scale(0.9)`,
          opacity: 0,
        },
      ],
      {
        duration: 700 + Math.random() * 300,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    ).onfinish = () => el.remove();
  }
}

document.addEventListener("click", (e) => {
  const button = (e.target as Element | null)?.closest<HTMLElement>(
    "[data-copy-target]",
  );
  if (!button) return;
  const box = button.getBoundingClientRect();
  burst(box.left + box.width / 2, box.top + box.height / 2);
  document.dispatchEvent(new CustomEvent("fx:copied"));
});
