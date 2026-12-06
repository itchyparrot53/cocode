// fx-14: a pill that slides to the selected tab, with a lime underline.
// (The screen crossfade lives in main.js, where tabs are switched.)
import { $$ } from "./util";

for (const list of $$('.tabs[role="tablist"]')) {
  const ink = document.createElement("span");
  ink.className = "tab-ink";
  ink.setAttribute("aria-hidden", "true");
  list.prepend(ink);
  list.classList.add("has-ink");

  const place = () => {
    const tab = list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!tab || !tab.offsetWidth) return;
    ink.style.width = `${tab.offsetWidth}px`;
    ink.style.transform = `translateX(${tab.offsetLeft}px)`;
  };
  // No slide on first paint.
  ink.style.transition = "none";
  place();
  requestAnimationFrame(() => (ink.style.transition = ""));

  new MutationObserver(place).observe(list, {
    subtree: true,
    attributeFilter: ["aria-selected"],
  });
  new ResizeObserver(place).observe(list);
  document.fonts?.ready.then(place);
}
