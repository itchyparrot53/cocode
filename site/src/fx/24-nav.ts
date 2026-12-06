// fx-24: the nav marks the section you're reading, and a thin lime line under
// the header shows how far down the page you are (CSS does it where the
// browser has scroll timelines; this fills in elsewhere).
import { $, $$, clamp } from "./util";

const links = $$<HTMLAnchorElement>(".primary-nav a[href^='#']");
const targets = links
  .map((a) => document.getElementById(a.hash.slice(1)))
  .filter((el): el is HTMLElement => !!el);
const on = new Set<Element>();
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) on.add(entry.target);
      else on.delete(entry.target);
    }
    const current = [...on].pop();
    for (const a of links)
      a.classList.toggle("active", a.hash === `#${current?.id}`);
  },
  { rootMargin: "-45% 0px -54% 0px" },
);
targets.forEach((t) => observer.observe(t));

const bar = $(".scroll-progress");
if (bar && !CSS.supports("animation-timeline: scroll()")) {
  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.setProperty(
      "--p",
      String(clamp(window.scrollY / Math.max(1, max))),
    );
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}
