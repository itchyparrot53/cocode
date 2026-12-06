// fx-15: how sync works, in four steps that follow the scroll position while
// the section is pinned. Two people edit the same line at the same moment;
// the server orders the edits and shifts the later one; both screens match.
import { $, $$, clamp } from "./util";

const section = $("[data-sync]");

if (section) {
  const A = 200;
  const B = 14;
  const ins = (text: string, h: number) =>
    `<span class="ins" style="--h:${h}">${text}</span>`;
  const ok = (text: string) => `<span class="ok">${text}</span>`;
  const mu = (text: string) => `<span class="c-mu">${text}</span>`;

  type Stage = { a: string; b: string; opA: string; opB: string; log: string };
  const STAGES: Stage[] = [
    {
      a: "hello world",
      b: "hello world",
      opA: "",
      opB: "",
      log: `rev 41  hello world`,
    },
    {
      a: `hello ${ins("big ", A)}world`,
      b: `hello world${ins("!", B)}`,
      opA: `insert "big " at 6`,
      opB: `insert "!" at 11`,
      log: `rev 41  hello world\n${mu("two edits on their way…")}`,
    },
    {
      a: `hello ${ins("big ", A)}world`,
      b: `hello world${ins("!", B)}`,
      opA: `insert "big " at 6`,
      opB: `insert "!" at 11`,
      log: `1  insert "big " at 6   ${mu("Null Pointer")}\n2  insert "!" at 11 ${ok("→ 15")}  ${mu("Rogue Daemon")}`,
    },
    {
      a: `hello ${ins("big ", A)}world${ins("!", B)}`,
      b: `hello ${ins("big ", A)}world${ins("!", B)}`,
      opA: ok("✓ rev 43"),
      opB: ok("✓ rev 43"),
      log: `rev 43  hello big world! ${ok("✓")}\n${mu("same text everywhere")}`,
    },
  ];

  const a = $("[data-sync-a]", section)!;
  const b = $("[data-sync-b]", section)!;
  const opA = $("[data-sync-op-a]", section)!;
  const opB = $("[data-sync-op-b]", section)!;
  const log = $("[data-sync-log]", section)!;
  const steps = $$("[data-sync-step]", section);
  const dots = $$(".sync-dots i", section);

  let current = -1;
  const show = (n: number) => {
    if (n === current) return;
    current = n;
    const s = STAGES[n];
    a.innerHTML = s.a;
    b.innerHTML = s.b;
    log.innerHTML = s.log;
    for (const [el, html] of [
      [opA, s.opA],
      [opB, s.opB],
    ] as const) {
      el.innerHTML = html;
      el.classList.toggle("on", !!html);
    }
    steps.forEach((el, i) => el.classList.toggle("on", i === n));
    dots.forEach((el, i) => el.classList.toggle("on", i <= n));
  };

  let queued = false;
  const update = () => {
    queued = false;
    const box = section.getBoundingClientRect();
    const room = box.height - window.innerHeight;
    const progress = clamp(-box.top / Math.max(1, room));
    show(
      Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length * 0.999)),
    );
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  update();
}
