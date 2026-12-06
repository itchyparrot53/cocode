// fx-02: fade the right edge of an install command while a line runs off it.
import { $$ } from "./util";

for (const pre of $$("pre", document.querySelector(".install") || undefined)) {
  const update = () => {
    const more = pre.scrollWidth - pre.clientWidth - pre.scrollLeft > 2;
    pre.classList.toggle("has-more", more);
  };
  pre.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(pre);
  document.fonts?.ready.then(update);
}
