const GLYPHS = "{}<>;=()/*#$";

/**
 * A burst of code glyphs from a point on screen, for copy moments (B3). Does
 * nothing for people who prefer reduced motion.
 */
export function burst(x: number, y: number, color = "#c6f36b") {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 12; i++) {
    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    Object.assign(el.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      zIndex: "2000",
      pointerEvents: "none",
      color,
      font: `600 13px/1 "Geist Mono Variable", ui-monospace, monospace`,
      textShadow: `0 0 10px ${color}`,
    });
    document.body.append(el);
    const angle = Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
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
          transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 18}px)) scale(0.9)`,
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

/** Bursts from the centre of an element. */
export function burstFrom(el: Element | null, color?: string) {
  if (!el) return;
  const box = el.getBoundingClientRect();
  burst(box.left + box.width / 2, box.top + box.height / 2, color);
}
