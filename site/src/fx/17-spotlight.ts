// fx-17: a soft spotlight and a lit border that follow the pointer over cards.
import { $$, finePointer } from "./util";

if (finePointer) {
  for (const el of $$(".step, .mood, .config, .arch, .faq, .tile")) {
    el.dataset.spot = "";
  }
  document.addEventListener(
    "pointermove",
    (e) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(
        "[data-spot]",
      );
      if (!el) return;
      const box = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - box.left}px`);
      el.style.setProperty("--my", `${e.clientY - box.top}px`);
    },
    { passive: true },
  );
}
