// fx-23: a ⌘K / Ctrl K command palette. Jump to a section, copy the Docker
// command, open GitHub or the docs, or make Coco hop.
import { $, esc, finePointer } from "./util";

const REPO = "https://github.com/itchyparrot53/cocode";
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

type Command = { label: string; hint: string; run: () => void };

const go = (id: string) => () =>
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
const open = (url: string) => () => window.open(url, "_blank", "noopener");

const COMMANDS: Command[] = [
  { label: "Get started", hint: "#self-host", run: go("self-host") },
  { label: "How sync works", hint: "#sync", run: go("sync") },
  { label: "Features", hint: "#features", run: go("features") },
  { label: "Meet Coco", hint: "#coco", run: go("coco") },
  { label: "FAQ", hint: "#faq", run: go("faq") },
  {
    label: "Copy the Docker command",
    hint: "docker run",
    run: () => {
      const code = document.getElementById("cmd-docker");
      const text = (code?.dataset.full || code?.textContent || "").trim();
      navigator.clipboard?.writeText(text).catch(() => {});
      document.dispatchEvent(new CustomEvent("fx:copied"));
    },
  },
  { label: "Star on GitHub", hint: "github.com", run: open(REPO) },
  {
    label: "Deployment guide",
    hint: "docs",
    run: open(`${REPO}/blob/main/docs/DEPLOYMENT.md`),
  },
  {
    label: "Architecture",
    hint: "docs",
    run: open(`${REPO}/blob/main/docs/ARCHITECTURE.md`),
  },
  {
    label: "Changelog",
    hint: "docs",
    run: open(`${REPO}/blob/main/CHANGELOG.md`),
  },
  {
    label: "Ask a question",
    hint: "discussions",
    run: open(`${REPO}/discussions`),
  },
  { label: "Report a bug", hint: "issues", run: open(`${REPO}/issues`) },
  {
    label: "Make Coco hop",
    hint: "!",
    run: () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(
        () =>
          $(".hero canvas[data-coco]")?.dispatchEvent(
            new CustomEvent("coco:cheer"),
          ),
        500,
      );
    },
  },
];

const dialog = document.createElement("dialog");
dialog.className = "palette";
dialog.setAttribute("aria-label", "Command palette");
dialog.innerHTML = `
  <div class="palette-field"><span aria-hidden="true">&gt;</span>
    <input type="text" placeholder="Jump to, copy or open…" aria-label="Search commands"
      role="combobox" aria-expanded="true" aria-controls="palette-list" autocomplete="off" spellcheck="false" />
  </div>
  <ul id="palette-list" role="listbox"></ul>
  <div class="palette-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> run</span><span><kbd>esc</kbd> close</span></div>`;
document.body.append(dialog);

const input = dialog.querySelector("input")!;
const list = dialog.querySelector("ul")!;
let shown: Command[] = [];
let active = 0;

const paint = () => {
  const q = input.value.trim().toLowerCase();
  shown = COMMANDS.filter(
    (c) => !q || `${c.label} ${c.hint}`.toLowerCase().includes(q),
  );
  active = Math.min(active, Math.max(0, shown.length - 1));
  list.innerHTML = shown.length
    ? shown
        .map(
          (c, i) =>
            `<li><button type="button" role="option" id="pc-${i}" aria-selected="${i === active}" data-i="${i}">${esc(c.label)}<span class="hint">${esc(c.hint)}</span></button></li>`,
        )
        .join("")
    : `<li class="palette-empty">Nothing matches. Try "copy" or "docs".</li>`;
  input.setAttribute(
    "aria-activedescendant",
    shown.length ? `pc-${active}` : "",
  );
  list
    .querySelector('[aria-selected="true"]')
    ?.scrollIntoView({ block: "nearest" });
};

const show = () => {
  if (dialog.open) return;
  input.value = "";
  active = 0;
  paint();
  dialog.showModal();
  input.focus();
};
const run = (i: number) => {
  const command = shown[i];
  if (!command) return;
  dialog.close();
  command.run();
};

input.addEventListener("input", () => {
  active = 0;
  paint();
});
input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const step = e.key === "ArrowDown" ? 1 : -1;
    active = (active + step + shown.length) % Math.max(1, shown.length);
    paint();
    e.preventDefault();
  } else if (e.key === "Enter") {
    run(active);
    e.preventDefault();
  }
});
list.addEventListener("click", (e) => {
  const button = (e.target as Element).closest<HTMLElement>("[data-i]");
  if (button) run(Number(button.dataset.i));
});
list.addEventListener("pointermove", (e) => {
  const button = (e.target as Element).closest<HTMLElement>("[data-i]");
  if (button && Number(button.dataset.i) !== active) {
    active = Number(button.dataset.i);
    paint();
  }
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (dialog.open) dialog.close();
    else show();
  }
});

const button = $<HTMLButtonElement>("[data-palette-open]");
if (button && finePointer) {
  const mod = $("[data-mod-key]", button);
  if (mod && !isMac) mod.textContent = "Ctrl";
  button.hidden = false;
  button.addEventListener("click", show);
}
