// fx-19: the Docker command types itself the first time it's on screen, and
// then simply stays. Copy always copies the whole command (data-full).
import { $, onceVisible, reduceMotion } from "./util";

const code = $("#cmd-docker");
const pre = code?.parentElement;

if (code && pre && !reduceMotion) {
  const full = code.textContent || "";
  code.dataset.full = full;
  onceVisible(
    pre,
    () => {
      // Hold the height so nothing below jumps while it types.
      pre.style.minHeight = `${pre.offsetHeight}px`;
      code.textContent = "";
      code.classList.add("typing");
      let i = 0;
      const next = () => {
        if (i >= full.length) {
          code.classList.remove("typing");
          pre.style.minHeight = "";
          return;
        }
        code.textContent = full.slice(0, ++i);
        const ch = full[i - 1];
        setTimeout(next, ch === "\n" ? 110 : 5 + Math.random() * 10);
      };
      setTimeout(next, 300);
    },
    0.6,
  );
}
