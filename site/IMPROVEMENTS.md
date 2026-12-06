# Landing site: 25 visual improvements

The plan for the landing site pass, and the guide to removing any piece of it.
This file is not published (the Pages workflow drops it).

Every change carries a tag, `fx-NN`, in four places, so one can be taken out
without touching the rest:

- **Markup:** `<!-- fx-NN -->` comments in `site/index.html`.
- **Styles:** a `/* fx-NN … */` block in `site/fx.css`.
- **Script:** `site/src/fx/NN-name.ts`, imported from `site/src/fx/index.ts`.
  Built to `site/assets/fx.js` by `make site`.
- **Small edits to existing files:** marked `fx-NN` in comments, in
  `site/main.js`, `site/src/coco.ts` and `site/src/field.ts`.

To remove one, delete its import line in `site/src/fx/index.ts`, its block in
`site/fx.css` and its tagged markup, then run `make site`.

Everything respects `prefers-reduced-motion` (still frames, no typing, no tilt)
and pauses when offscreen or when the tab is hidden.

## Fixes

| #   | Change                                                                                                                                                                                                | Where                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 01  | Stats row fits above the fold on a 1440×900 laptop: tighter hero spacing, and Coco scales with screen height.                                                                                         | `fx.css`                                  |
| 02  | Install commands fit on a phone: one flag per line, smaller type, and a fade on the right edge whenever a line still runs off.                                                                        | `index.html`, `fx.css`, `02-overflow.ts`  |
| 03  | Video poster is a mid-tour frame (Coco above two cursors), with a lime play button instead of the browser's controls until it plays.                                                                  | `assets/video-poster.webp`, `03-video.ts` |
| 04  | Each step card gets a small picture (today's pad link being made, the link being copied and joined, two cursors on one line). It plays once when it scrolls into view, then stays on its final frame. | `index.html`, `04-steps.ts`               |

## The ASCII engine across the page

| #   | Change                                                                                                                                      | Where                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 05  | Removed: decoding text from random glyphs felt like noise.                                                                                  |                                        |
| 06  | A full-width ASCII "CoCode" wordmark in the footer, lit by the pointer.                                                                     | `index.html`, `06-wordmark.ts`         |
| 07  | The closing call to action gets a live Coco and a calmer copy of the hero field.                                                            | `index.html`, `field.ts`               |
| 08  | A small Coco rides along in the corner once you scroll past the hero. Guard by Self-host, sleepy by the FAQ, happy when you copy a command. | `index.html`, `08-buddy.ts`, `coco.ts` |
| 09  | ASCII dividers between sections that ripple as they scroll into view.                                                                       | `index.html`, `09-rules.ts`            |
| 10  | A carousel of languages under the features: drifts slowly, pauses on hover, drag to scrub. Still and wrapped for reduced motion.            | `index.html`, `10-marquee.ts`          |

## The product, live

| #   | Change                                                                                                                                          | Where                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 11  | The Editor tab is a live, fake pad in HTML: Rust code, two people selecting and typing, the people list. The other tabs keep their screenshots. | `index.html`, `11-pad.ts`  |
| 12  | Visitors can type into the two-cursor demo. They get a third cursor with a random hacker name, and the others make room.                        | `index.html`, `main.js`    |
| 13  | The product window starts tilted back and flattens as it scrolls into place. CSS scroll-driven animation; no script.                            | `fx.css`                   |
| 14  | Screen tabs crossfade with View Transitions, and a lime pill slides to the selected tab in every tab list.                                      | `main.js`, `14-tabs.ts`    |
| 15  | A pinned "How sync works" walkthrough: two edits at the same moment, the server puts them in order, both screens match. Driven by scroll.       | `index.html`, `15-sync.ts` |

## Features

| #   | Change                                                                                                                                               | Where                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 16  | The feature list becomes a bento grid, two large tiles and six small, each with a tiny ASCII picture that plays once when it scrolls in, then holds. | `index.html`, `16-bento.ts` |
| 17  | A soft spotlight follows the pointer across cards, and their border lights up nearest the pointer.                                                   | `17-spotlight.ts`, `fx.css` |
| 18  | Bigger glyph badges, lime on hover. (The blinking caret was removed.)                                                                                | `fx.css`                    |

## Self-host and details

| #   | Change                                                                                                                                                                                                                                                                       | Where                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 19  | The Docker command types itself once when it's first seen, then stays. (No fake pull output.)                                                                                                                                                                                | `19-terminal.ts`, `main.js`              |
| 20  | Copying a command sends a burst of code glyphs from the button, and the corner Coco hops.                                                                                                                                                                                    | `20-burst.ts`                            |
| 21  | A lime pulse travels the architecture diagram, from the browser to the database.                                                                                                                                                                                             | `index.html`, `21-arch.ts`               |
| 22  | Terminal-style section numbers (`[04] features`) and faint `+` marks at section corners.                                                                                                                                                                                     | `index.html`, `fx.css`                   |
| 23  | A ⌘K / Ctrl K command palette: jump to a section, copy the Docker command, open GitHub or the docs.                                                                                                                                                                          | `index.html`, `23-palette.ts`            |
| 24  | The nav highlights the section you're in, and a thin lime progress line runs under the header.                                                                                                                                                                               | `index.html`, `24-nav.ts`                |
| 25  | A very subtle film grain over the page and a soft glow that follows the pointer outside the hero.                                                                                                                                                                            | `fx.css`, `25-glow.ts`                   |
| 26  | Coco's playground replaces the four mood cards: one ASCII engine draws the stage, floor, Coco, speech bubbles and particles. Click to hop, drag, click the floor to walk, rub for hearts, feed him code, lights off for a torch, mood buttons, falls asleep when left alone. | `index.html`, `26-coco-lab.ts`, `fx.css` |

Also: the tour's second line is now "From link to live code.", and the video
starts muted.

## Checks

- Desktop 1440×900 and phone 390×844, top to bottom.
- Reduced motion: still frames, nothing typing or tilting.
- Keyboard: tabs, palette, demo typing, Coco.
- No console errors, and the frame budget stays well under 16 ms.
