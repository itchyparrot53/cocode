// CoCode landing site. No framework, no tracking, no cookies.
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Header: solid once the page scrolls.
  const header = $(".site-header");
  const sentinel = $(".scroll-sentinel");
  if (header && sentinel && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) =>
      header.classList.toggle("scrolled", !entry.isIntersecting),
    ).observe(sentinel);
  }

  // Mobile menu.
  const toggle = $(".menu-toggle");
  const menu = $("#mobile-menu");
  const setMenu = (open) => {
    if (!toggle || !menu) return;
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    header.classList.toggle("open", open);
  };
  toggle?.addEventListener("click", () =>
    setMenu(toggle.getAttribute("aria-expanded") !== "true"),
  );
  menu?.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      toggle?.getAttribute("aria-expanded") === "true"
    ) {
      setMenu(false);
      toggle.focus();
    }
  });
  window
    .matchMedia("(min-width: 961px)")
    .addEventListener("change", (event) => {
      if (event.matches) setMenu(false);
    });

  // Tab lists: arrow keys move between tabs, as the ARIA pattern expects.
  const wireTabs = (list, onSelect) => {
    const tabs = $$('[role="tab"]', list);
    const select = (tab, focus) => {
      for (const other of tabs) {
        const selected = other === tab;
        other.setAttribute("aria-selected", String(selected));
        other.tabIndex = selected ? 0 : -1;
      }
      if (focus) tab.focus();
      onSelect(tab);
    };
    tabs.forEach((tab, index) => {
      tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
      tab.addEventListener("click", () => select(tab, false));
      tab.addEventListener("keydown", (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (event.key === "Home") select(tabs[0], true);
        else if (event.key === "End") select(tabs[tabs.length - 1], true);
        else if (step)
          select(tabs[(index + step + tabs.length) % tabs.length], true);
        else return;
        event.preventDefault();
      });
    });
  };

  // Product screenshots.
  const shots = {
    "editor-dark": [
      "A CoCode pad with two people editing Rust, a collaborator's name tag on their cursor, and the people list.",
      "Two people, one pad. Every cursor carries a name.",
    ],
    "welcome-dark": [
      "The CoCode welcome page with Coco, a New pad button and a box to join a pad.",
      "The welcome page. One button starts a pad.",
    ],
    "lock-dark": [
      "A locked pad asking for its password, with Coco on guard.",
      "A locked pad. Coco keeps watch until the password is right.",
    ],
    "editor-light": [
      "The CoCode editor in its light theme.",
      "The light theme, for bright rooms and projectors.",
    ],
  };
  const shotImg = $("[data-shot-img]");
  const shotCaption = $("[data-shot-caption]");
  const productTabs = $(".window .tabs");
  if (productTabs && shotImg) {
    // Warm the cache so switching is instant.
    const warm = () =>
      Object.keys(shots).forEach((name) => {
        const img = new Image();
        img.src = `./assets/shots/${name}.webp`;
      });
    window.addEventListener("load", () => setTimeout(warm, 800), {
      once: true,
    });

    wireTabs(productTabs, (tab) => {
      const name = tab.dataset.shot;
      const [alt, caption] = shots[name];
      // fx-11: the live pad stands in for the Editor screenshot once ready.
      const live = $("[data-pad-live][data-ready]");
      const swap = () => {
        shotImg.src = `./assets/shots/${name}.webp`;
        shotImg.alt = alt;
        shotCaption.textContent = caption;
        shotImg.classList.remove("swapping");
        if (live) {
          live.hidden = name !== "editor-dark";
          shotImg.hidden = !live.hidden;
        }
      };
      if (reduceMotion.matches) return swap();
      // fx-14: crossfade with View Transitions where the browser has them.
      if (document.startViewTransition) {
        document.startViewTransition(swap);
        return;
      }
      shotImg.classList.add("swapping");
      setTimeout(swap, 180);
    });
  }

  // Install methods.
  const installTabs = $(".install-tabs");
  if (installTabs) {
    wireTabs(installTabs, (tab) => {
      for (const other of $$('[role="tab"]', installTabs)) {
        $(`#${other.getAttribute("aria-controls")}`).hidden = other !== tab;
      }
    });
  }

  // Copy buttons.
  const live = document.createElement("div");
  live.className = "visually-hidden";
  live.setAttribute("aria-live", "polite");
  document.body.append(live);
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy-target]");
    if (!button) return;
    const source = document.getElementById(button.dataset.copyTarget);
    const label = $(".copy-label", button);
    let copied = false;
    try {
      // fx-19: the typed-out command keeps its full text in data-full.
      await navigator.clipboard.writeText(
        (source.dataset.full || source.textContent).trim(),
      );
      copied = true;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    label.textContent = copied ? "Copied" : "Selected";
    button.classList.toggle("done", copied);
    live.textContent = copied
      ? "Copied to clipboard"
      : "Command selected. Press copy.";
    clearTimeout(button._reset);
    button._reset = setTimeout(() => {
      label.textContent = "Copy";
      button.classList.remove("done");
    }, 1600);
  });

  // GitHub stars and latest release. Optional: fallbacks stay if it fails.
  const API = "https://api.github.com/repos/itchyparrot53/cocode";
  const formatCount = (n) =>
    n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
  Promise.allSettled([
    fetch(API).then((r) => (r.ok ? r.json() : Promise.reject())),
    fetch(`${API}/releases?per_page=1`).then((r) =>
      r.ok ? r.json() : Promise.reject(),
    ),
  ]).then(([repo, release]) => {
    const stars =
      repo.status === "fulfilled"
        ? Number(repo.value.stargazers_count) || 0
        : 0;
    if (stars > 0) {
      for (const el of $$("[data-stars]")) {
        el.textContent = formatCount(stars);
        el.hidden = false;
      }
    }
    const tag =
      release.status === "fulfilled" ? release.value[0]?.tag_name : null;
    if (tag) {
      for (const el of $$("[data-version]")) el.textContent = tag;
    }
  });

  // Reveal sections as they scroll in.
  const revealed = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    revealed.forEach((el, i) => {
      el.style.transitionDelay = `${(i % 4) * 60}ms`;
      observer.observe(el);
    });
  } else {
    revealed.forEach((el) => el.classList.add("in"));
  }

  // Two people typing in the same file. When one inserts before the other,
  // the other's cursor shifts along: a tiny picture of what OT does.
  const demo = $("[data-demo]");
  if (demo) {
    const START =
      'function greet(name) {\n  \n}\n\ntest("greets Coco", () => {\n  \n});\n';
    const people = [
      {
        name: "Null Pointer",
        hue: 200,
        line: 1,
        text: "return `Hello, ${name}`;",
      },
      {
        name: "Rogue Daemon",
        hue: 14,
        line: 5,
        text: 'expect(greet("Coco")).toBe("Hello, Coco");',
      },
    ];
    const lineEnd = (text, line) => {
      let offset = -1;
      for (let i = 0; i <= line; i++) offset = text.indexOf("\n", offset + 1);
      return offset;
    };
    const escape = (s) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const TOKENS =
      /("[^"\n]*"?|`[^`\n]*`?)|\b(function|return|const|let)\b|([A-Za-z_]\w*)(?=\()|([{}()[\];,.=>])/g;

    const render = (text, cursors) => {
      const classes = new Array(text.length).fill("");
      for (const m of text.matchAll(TOKENS)) {
        const cls = m[1] ? "tok-s" : m[2] ? "tok-k" : m[3] ? "tok-f" : "tok-p";
        for (let i = m.index; i < m.index + m[0].length; i++) classes[i] = cls;
      }
      let html = '<span class="ln">';
      let open = "";
      const close = () => {
        if (open) html += "</span>";
        open = "";
      };
      for (let i = 0; i <= text.length; i++) {
        for (const c of cursors) {
          if (c.offset !== i) continue;
          close();
          html += `<span class="caret" style="--hue:${c.hue}"><span class="caret-tag">${c.name}</span></span>`;
        }
        if (i === text.length) break;
        const ch = text[i];
        if (ch === "\n") {
          close();
          html += '</span><span class="ln">';
          continue;
        }
        if (classes[i] !== open) {
          close();
          if (classes[i]) html += `<span class="${classes[i]}">`;
          open = classes[i];
        }
        html += escape(ch);
      }
      close();
      demo.innerHTML = `${html}</span>`;
    };

    let text = START;
    let cursors = [];
    let typed = [];
    // fx-12: a visitor who clicks the demo joins as a third person.
    let visitor = null;
    let lastKey = 0;
    const reset = () => {
      text = START;
      cursors = people.map((p) => ({ ...p, offset: lineEnd(START, p.line) }));
      typed = people.map(() => 0);
      if (visitor) {
        visitor.offset = text.length;
        cursors.push(visitor);
      }
    };
    const finish = () => {
      // The final state, for reduced motion.
      reset();
      for (const c of cursors) {
        const at = lineEnd(text, c.line);
        text = text.slice(0, at) + c.text + text.slice(at);
      }
      cursors.forEach((c) => {
        if (c !== visitor) c.offset = lineEnd(text, c.line);
      });
      render(text, cursors);
    };

    if (reduceMotion.matches) {
      finish();
    } else {
      reset();
      render(text, cursors);
      let visible = false;
      let timer = 0;
      const step = () => {
        timer = 0;
        if (!visible || document.hidden) return;
        const busy = cursors.filter((c, i) => typed[i] < c.text.length);
        if (busy.length === 0) {
          timer = setTimeout(() => {
            // fx-12: don't wipe the file while the visitor is typing.
            if (performance.now() - lastKey < 12000) {
              timer = 0;
              step();
              return;
            }
            reset();
            render(text, cursors);
            timer = setTimeout(step, 900);
          }, 3200);
          return;
        }
        const who = busy[Math.floor(Math.random() * busy.length)];
        const index = cursors.indexOf(who);
        const ch = who.text[typed[index]++];
        const at = who.offset;
        text = text.slice(0, at) + ch + text.slice(at);
        for (const c of cursors) if (c.offset >= at) c.offset++;
        render(text, cursors);
        // Bursts of typing with the odd pause, like a person.
        const pause =
          Math.random() < 0.08
            ? 380 + Math.random() * 400
            : 45 + Math.random() * 80;
        timer = setTimeout(step, pause);
      };
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !timer) timer = setTimeout(step, 400);
      }).observe(demo);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && visible && !timer)
          timer = setTimeout(step, 400);
      });
    }

    // fx-12: click the demo to type with them. The others' cursors move to
    // make room when you type before them, which is what OT does for real.
    const input = $("[data-demo-input]");
    const editorEl = $("[data-demo-editor]");
    if (input && editorEl) {
      const NAMES = [
        "Kernel Panic",
        "Stack Smasher",
        "Byte Bandit",
        "Cache Miss",
        "Zero Day",
        "Root Shell",
        "Bit Flipper",
        "Race Condition",
      ];
      const join = () => {
        if (visitor) return;
        const name = NAMES[Math.floor(Math.random() * NAMES.length)];
        visitor = { name, hue: 280, text: "", offset: text.length };
        cursors.push(visitor);
        editorEl.classList.add("joined");
        const avatar = $("[data-visitor-avatar]");
        if (avatar) {
          avatar.textContent = name[0];
          avatar.style.setProperty("--hue", "280");
          avatar.hidden = false;
        }
        const presence = $("[data-presence]");
        if (presence) presence.textContent = "3 people here";
        render(text, cursors);
      };
      const edit = (at, remove, insert) => {
        text = text.slice(0, at) + insert + text.slice(at + remove);
        const delta = insert.length - remove;
        for (const c of cursors) {
          if (c !== visitor && c.offset > at)
            c.offset = Math.max(at, c.offset + delta);
        }
        visitor.offset = at + insert.length;
        lastKey = performance.now();
        render(text, cursors);
      };
      editorEl.addEventListener("click", () => {
        input.focus({ preventScroll: true });
        join();
      });
      input.addEventListener("focus", join);
      input.addEventListener("input", () => {
        const value = input.value.replace(/\r/g, "");
        input.value = "";
        if (!value || !visitor || text.length > 900) return;
        edit(visitor.offset, 0, value);
      });
      input.addEventListener("keydown", (event) => {
        if (!visitor) return;
        const move = (to) => {
          visitor.offset = Math.max(0, Math.min(text.length, to));
          render(text, cursors);
        };
        if (event.key === "Backspace") {
          if (visitor.offset > 0) edit(visitor.offset - 1, 1, "");
        } else if (event.key === "Enter") edit(visitor.offset, 0, "\n");
        else if (event.key === "ArrowLeft") move(visitor.offset - 1);
        else if (event.key === "ArrowRight") move(visitor.offset + 1);
        else if (event.key === "Escape") input.blur();
        else return;
        event.preventDefault();
      });
    }
  }
})();
