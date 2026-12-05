# CoCode brand kit

The reference for how CoCode looks, sounds and draws Coco. Use it for the app,
the README, social images, and any art you commission or generate.

<img src="logo-lockup-dark.svg" alt="CoCode logo on dark" width="480" />

All SVGs in this folder are generated from the app's own code by
`npm run brand`, so they always match the product. Don't edit them by hand.

| File                                            | Use                                                      |
| ----------------------------------------------- | -------------------------------------------------------- |
| `logo-mark.svg`                                 | The mark alone: app icons, favicons, avatars             |
| `logo-lockup-dark.svg`, `logo-lockup-light.svg` | Mark and wordmark together                               |
| `coco.svg`, `coco-reference.png`                | Coco, front on, for reference and image prompts          |
| `coco-moods.svg`, `coco-moods-reference.png`    | Coco's four moods                                        |
| `palette.svg`                                   | Colour swatches                                          |
| `readme-hero.webp`                              | README hero and GitHub social preview                    |
| `readme-hero.svg`                               | Generated fallback banner, built from the app's renderer |
| [`HERO-PROMPT.md`](HERO-PROMPT.md)              | Prompt for generating the README hero image              |

---

## 1. Strategy

**What CoCode is.** A self-hosted code editor where everyone with the link edits
the same code at once. No accounts, nothing to install.

**Who it's for.** Developers pairing, teachers and students, interviewers,
hackathon teams, and anyone who wants to share code without handing it to a
SaaS.

**The promise.** Open a pad, send the link, and you're coding together in
seconds, on your own server.

**Core metaphor: a prompt with a face.** A blinking cursor is the loneliest
thing in software. CoCode is what happens when someone else's cursor shows up.
Coco embodies that: a terminal creature whose eyes are two cursors and whose
mouth is a prompt.

**Personality.**

| CoCode is          | CoCode is not         |
| ------------------ | --------------------- |
| Precise            | Corporate             |
| Friendly           | Cute for its own sake |
| Quiet, confident   | Loud, hypey           |
| Hacker-playful     | Edgy or "l33t"        |
| Private by default | Data-hungry           |

**Taglines.** Primary: _Write code together. Just share the link._ Secondary,
for small spaces: _Two cursors. One pad._

---

## 2. Logo

<img src="logo-mark.svg" alt="CoCode mark" width="96" />

**The mark** is Coco's face reduced to four shapes: a rounded terminal body, two
block-cursor eyes, an underscore mouth, and the live light on the antenna,
offset to the upper right.

- **Why it works:** it reads as a terminal, a face and a cursor at once, and
  survives at 16 px.
- **Construction:** a 32-unit grid. Body 28 × 25 with a 9-unit corner radius.
  Eyes 3.6 × 8 at x 10 and 18.4. Mouth 7 × 2 centred. Light: radius 2.6 at (23,
  3.6).
- **Wordmark:** "CoCode" in Geist Semibold, tracking -4.5%. Capital C twice, no
  space, never "Cocode" or "Co-Code".
- **Clear space:** at least the height of an eye on every side.
- **Colour:** lime features on ink (default), lime on charcoal, or ink features
  on lime. Nothing else.

Don't add gradients, outlines, shadows or extra features to the mark, rotate it,
or recolour the eyes and mouth separately.

---

## 3. Colour

<img src="palette.svg" alt="CoCode palette" width="100%" />

CoCode is **dark-first** with **one accent**. Lime means _live_: the connection
light, Coco's eyes, focus, selection. If everything is lime, nothing is.

| Token     | Dark      | Light                           | Use                   |
| --------- | --------- | ------------------------------- | --------------------- |
| `canvas`  | `#0f0f11` | `#f3f3f0`                       | Page background       |
| `surface` | `#141417` | `#fbfbf9`                       | Editor, cards         |
| `raised`  | `#1b1b1f` | `#fefefd`                       | Inputs, popovers      |
| `line`    | `#27272c` | `#e1e1db`                       | Hairlines and borders |
| `fg`      | `#ececea` | `#17171b`                       | Primary text          |
| `muted`   | `#a2a2aa` | `#5b5b63`                       | Supporting text       |
| `accent`  | `#c6f36b` | `#c6f36b` fills, `#86b32e` text | The one accent        |

**Coco's lighting colours:** lit `#ececea`, shadow slate `#607296`, rim and eyes
`#c6f36b`, floor shadow `#82828a`. On light backgrounds Coco is ink (`#17171b`
to `#5c606e`) with lime `#6ea01e`.

**Collaborator colours** are the only other hues: each person gets a random hue
at 70% saturation for their avatar, cursor and name tag. They're for people,
never decoration.

Never pure black (`#000`) or pure white (`#fff`), no purple-blue "AI" gradients,
and no second accent.

---

## 4. Typography

| Role                    | Typeface           | Setting                                |
| ----------------------- | ------------------ | -------------------------------------- |
| Headlines               | Geist Semibold     | Tight: tracking -4.5%, line height 1.0 |
| Headline second line    | Geist Mono Regular | Muted colour, tracking -7%, same size  |
| UI and body             | Geist              | 400 and 500, line height 1.55          |
| Code, pad codes, labels | Geist Mono         | 13.5 px in the editor                  |

The signature pairing is a sans line followed by a mono line:

> **Write code together.** > `Just share the link.`

Sentence case everywhere. No all-caps labels and no letter-spaced eyebrows.

---

## 5. Coco

<img src="coco-reference.png" alt="Coco, front on" width="360" />

Coco is a small terminal creature made **entirely of monospace characters**.
He's never drawn as a vector cartoon, a 3D model or a photo: if it isn't made of
glyphs, it isn't Coco.

### Anatomy

| Part         | Description                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Body         | A soft rounded box, slightly wider than tall (about 1.25 : 1), like a squashed terminal window with very round corners |
| Feet         | Two small round nubs at the bottom, melting into the body                                                              |
| Eyes         | Two vertical **block cursors**, glowing lime, set a little above centre                                                |
| Mouth        | A short **underscore**, glowing lime: a prompt waiting for input                                                       |
| Antenna      | A thin stalk rising from the top, leaning slightly right, ending in a **lime live light** that pulses and blooms       |
| Floor shadow | A soft ellipse of dots under the feet                                                                                  |

### Material and light

- **Made of code:** edges use light glyphs (`. : - =`), mid-tones use code
  characters (`{ } < > ; = ( ) [ ] / *`), and the dense core uses `x % # @ $`.
- **Lit like a sculpture:** a key light from the viewer's side (it follows the
  pointer in the app) makes lit areas near-white and shadowed areas slate blue.
- **Rim light:** a thin lime edge on the lit side.
- **Halo:** a faint, shimmering scatter of lime dots around the outline.
- **Opacity does the shading:** glyphs fade towards the edges rather than
  stopping hard.

### Moods

<img src="coco-moods-reference.png" alt="Coco's moods: idle, happy, guard, sleepy" width="100%" />

| Mood   | Face                                                | Where                                                |
| ------ | --------------------------------------------------- | ---------------------------------------------------- |
| Idle   | Cursor eyes, looks around, blinks every few seconds | Welcome page, empty pads                             |
| Happy  | Eyes become `^ ^`, wider mouth, leans in            | Hover, click (with a hop and a burst of code glyphs) |
| Guard  | Narrowed eyes, calm                                 | Lock screen                                          |
| Sleepy | Eyes nearly shut, slow breathing, drifting `z Z`    | Connecting, loading                                  |

### Rules

- One Coco per scene, centred, with space around him.
- No arms, hands, hats, props, speech bubbles or extra limbs.
- Lime only on the eyes, mouth, antenna light, rim and halo. Never a lime body.
- He stands on things (a window edge, the floor line) and never floats without a
  shadow.
- Motion is calm: breathing, blinking, a small hop. No spinning, shaking or
  flashing.

---

## 6. Interface

- **Shapes:** interactive controls are fully rounded pills; containers (windows,
  cards, popovers) use a 14 px radius.
- **Lines:** 1 px hairlines in `line`. Shadows are rare and tinted, never pure
  black.
- **Layout:** centred hero, generous space, one primary action (white pill on
  dark, ink pill on light).
- **Live state:** a small lime dot. Reconnecting dims it and breathes.
- **Motion:** short and eased (`cubic-bezier(0.16, 1, 0.3, 1)`), and everything
  respects reduced motion.

---

## 7. Voice

Plain, warm and short. Say what happened and what to do.

| Write                                     | Not                             |
| ----------------------------------------- | ------------------------------- |
| "That's too much text"                    | "Error: payload exceeds limit!" |
| "This pad is locked"                      | "Access denied"                 |
| "Coco is waking up the server."           | "Initialising, please wait…"    |
| "Anyone with the link can edit this pad." | "Sharing permissions: public"   |

- Sentence case, contractions, no exclamation marks, no em dashes.
- Random names are hacker terms: "Rogue Daemon", "Null Pointer", "Phantom
  Packet".
- Coco never speaks in the UI. He reacts.

---

## 8. Imagery

**Do:** near-black scenes, terminal and editor windows, glowing monospace
glyphs, a single lime light source, film grain, soft bloom, wide empty space,
real product screenshots.

**Don't:** stock photos of people at laptops, robots, circuit-board clichés,
Matrix rain in green, neon cyberpunk, rainbow gradients, or busy dashboards.
