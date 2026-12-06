// fx-08: a small Coco in the corner once the hero is behind you. He guards
// the self-hosting section, dozes through the FAQ, hops when you copy, and
// steps aside wherever a bigger Coco is already on screen.
import { $, $$ } from "./util";

const buddy = $(".coco-buddy");
const coco = buddy?.querySelector<HTMLCanvasElement>("canvas");

if (buddy && coco) {
  const MOODS: Record<string, string> = { "self-host": "guard", faq: "sleepy" };
  const HIDE = new Set(["hero", "coco", "cta", "footer"]);
  const keyOf = (el: Element) =>
    el.id ||
    (el.matches(".hero")
      ? "hero"
      : el.matches(".cta")
        ? "cta"
        : el.matches(".site-footer")
          ? "footer"
          : "");

  const sections = $$("main > section, .site-footer");
  const current = new Set<Element>();
  const update = () => {
    // The section crossing the middle of the screen decides.
    const el = [...current].pop();
    const key = el ? keyOf(el) : "hero";
    buddy.classList.toggle("on", !HIDE.has(key));
    coco.dataset.mood = MOODS[key] || "idle";
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) current.add(entry.target);
        else current.delete(entry.target);
      }
      update();
    },
    { rootMargin: "-49% 0px -50% 0px" },
  );
  sections.forEach((s) => observer.observe(s));

  document.addEventListener("fx:copied", () => {
    if (buddy.classList.contains("on"))
      coco.dispatchEvent(new CustomEvent("coco:cheer"));
  });
}
