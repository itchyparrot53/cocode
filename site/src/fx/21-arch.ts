// fx-21: a lime pulse runs through the architecture diagram, from the browser
// over the WebSocket to the server, then on to memory and the database.
import { $, $$, animate, reduceMotion } from "./util";

const diagram = $(".arch-diagram");

if (diagram && !reduceMotion) {
  const at = (n: number) => $$(`[data-a="${n}"]`, diagram);
  const ORDER = [[0], [1], [2], [3], [4], [5, 6], [7]];
  const STEP = 170;
  const CYCLE = 3400;
  let start = -1;
  animate(diagram, 30, (now) => {
    if (start < 0) start = now;
    const t = (now - start) % CYCLE;
    ORDER.forEach((group, i) => {
      const on = t >= i * STEP && t < i * STEP + 460;
      for (const n of group)
        for (const el of at(n)) el.classList.toggle("on", on);
    });
  });
}
