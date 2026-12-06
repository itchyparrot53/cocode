# Bringing the website's look into the app

The landing site (site/) now has a strong visual language: Coco with a glowing
face, a live field of code glyphs around him, decoding mono type, lime name
tags, a command palette, and small moments of delight. This pass brings what
fits into the app, split by where it belongs.

**The rule for what goes where.** The welcome page is a launcher with
personality: it can be expressive, because people spend seconds there and it
sets the tone. The pad is a workspace: people spend hours there, so anything
added must be useful (status, speed, presence) or stay out of the way. Every
effect works in light and dark mode and respects reduced motion.

Each change is tagged in code comments (`A3`, `B5` and so on) so it can be found
and removed on its own.

## Shared pieces

| Piece               | What                                                                                                    | File                     |
| ------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------ |
| Coco's glowing face | Face cells draw as solid lime blocks with a glow, as on the site. Coco can be told to hop from outside. | `src/mascot/Mascot.tsx`  |
| Code field          | The site's glyph field as a React canvas: signal rings, pointer light, typists, shockwave. Theme-aware. | `src/fx/CodeField.tsx`   |
| Glyph burst         | A burst of code glyphs from a point, for copy moments.                                                  | `src/fx/burst.ts`        |
| Command palette     | ⌘K / Ctrl K palette, given its commands by the page.                                                    | `src/CommandPalette.tsx` |
| Brand mark          | The Coco logo mark from the site header.                                                                | `src/fx/BrandMark.tsx`   |

## Plan A: the welcome page (base URL)

| #   | Change                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Header gets the brand mark and a ⌘K chip.                                                                                                   |
| A2  | The live code field behind Coco: signal rings, pointer light, two people typing with name tags. Clicking Coco sends a shockwave through it. |
| A3  | Coco's glowing face (shared Mascot upgrade).                                                                                                |
| A4  | A status pill above Coco: the server you're on and the version (`● pads.example.com · v0.1.0`).                                             |
| A5  | Removed: decoding text from random glyphs felt like noise.                                                                                  |
| A6  | New pad previews its link: today's ID types out under the button, and clicking opens that exact ID. A reroll button picks another.          |
| A7  | One box to open a pad by name or link. As you type it says what will happen: a new pad, an existing one, or a locked one.                   |
| A8  | The screenshot becomes a live pad: two people editing Rust, selecting and typing. It tilts into place as it scrolls in.                     |
| A9  | Recent pads: pointer spotlight on the cards, mono IDs and a lit border on hover, under a mono section label.                                |
| A10 | ⌘K palette: new pad, open by name, recent pads, theme, about.                                                                               |
| A11 | Footer: the ASCII "CoCode" wordmark lit by the pointer, plus the site's faint grain and pointer glow (welcome page only).                   |

## Plan B: the pad

| #   | Change                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Header gets the brand mark (also the link home) and a ⌘K chip.                                                                                                                                    |
| B2  | ⌘K palette: copy link, switch language (type to filter), download, example code, follow someone, rename yourself, lock, theme, home.                                                              |
| B3  | Share sends a burst of glyphs from the button as the link is copied.                                                                                                                              |
| B4  | Collaborators' cursors and name tags styled like the site: hue pills with dark ink and a soft glow in dark mode. Smooth caret movement in the editor.                                             |
| B5  | Coco joins the sidebar as a status companion: idle when live, sleepy while reconnecting, on guard in a locked pad, happy when someone joins or you share. A line under him says what's happening. |
| B6  | Loading, connecting and the lock screen get a calm code field behind Coco.                                                                                                                        |
| B7  | The empty pad shows keyboard hints as chips: ⌘K for commands, paste to detect the language, share the link.                                                                                       |
| B8  | The live dot gets the site's soft ring, and pulses while reconnecting.                                                                                                                            |
| B9  | Sidebar labels in mono, like the site's section labels.                                                                                                                                           |

## Left on the website, on purpose

Marquee, bento grid, sync walkthrough, video, section numbers, scroll progress,
typing terminal, dividers and the corner Coco are there to explain and sell
CoCode. Inside the app they'd be noise: people already chose it. Grain and the
pointer glow stay off the pad so code stays crisp.

## Checks

- Unit tests, type check, lint and Prettier (`make check` minus Rust).
- The running app at desktop and phone sizes, dark and light, with a second
  person in the pad.
- Reduced motion: still frames, nothing decoding or typing.
