# README hero image prompt

A prompt for generating the banner at the top of the README. It follows the
[brand kit](BRAND.md).

## Output

- **Size:** 1280 × 640 (2:1). This is also GitHub's social preview size, so one
  image does both jobs.
- **Save as:** `docs/brand/readme-hero.webp` (or `.png`), then change the
  README's first `<img>` from `readme-hero.svg` to the new file. Upload the same
  image under **Settings → Social preview**.
- **Composition:** everything important inside the centre 1100 × 520, because
  GitHub crops social previews.

## Attach these as references

Image generators follow pictures better than words, so attach:

1. [`coco-reference.png`](coco-reference.png): Coco's exact shape, glyphs and
   lighting.
2. [`coco-moods-reference.png`](coco-moods-reference.png): his expressions.
3. [`logo-reference.png`](logo-reference.png): the mark and wordmark.
4. [`../screenshots/welcome-dark.jpg`](../screenshots/welcome-dark.jpg): the
   real product's look.

In Midjourney, use them with `--cref` (character) and `--sref` (style). In
ChatGPT or Gemini, upload them with the prompt.

---

## Main prompt

> A wide cinematic hero banner for an open-source developer tool called
> **CoCode**, a collaborative code editor. Aspect ratio 2:1.
>
> **Scene:** a near-black charcoal void (#0f0f11) with a very faint film grain
> and a soft lime-green glow (#c6f36b) rising from the bottom edge, like light
> spilling from a screen in a dark room. Lots of calm negative space.
>
> **Centre:** a small friendly creature named Coco, built entirely from glowing
> monospace text characters, like ASCII art come to life. His body is a soft
> rounded box, slightly wider than tall, with very round corners and two small
> round feet. The body is shaded only by the density and brightness of the
> characters: sparse dots and dashes at the edges, code symbols like
> `{ } < > ; = ( ) [ ] /` in the mid-tones, and dense `# @ % $` in the core. The
> characters are near-white on the lit left side and fade to cool slate blue on
> the shadow side, with a thin lime rim light along his upper-left edge. His
> face is a terminal prompt: two vertical glowing lime **block-cursor eyes** and
> a short glowing lime **underscore mouth**. A thin antenna rises from the top
> of his head, leaning slightly right, tipped with a small bright lime light
> that blooms softly. A faint scatter of lime dots shimmers around his outline.
> He has a soft elliptical floor shadow made of dim dots.
>
> **Coco stands on** the top edge of a minimal, floating dark code-editor window
> (#141417 with a 1 px #27272c border and 14 px rounded corners) that recedes
> slightly below him, out of focus. Inside the window, a few lines of dimly lit
> monospace code, and two text cursors with small name tags: a lime one and a
> warm coral one (#f0997b), suggesting two people editing the same code.
>
> **Text:** below Coco, centred, the headline "Write code together." in a clean,
> tight geometric sans-serif (like Geist Semibold) in off-white #ececea, and
> beneath it "Just share the link." in a monospace font, in muted grey #a2a2aa.
>
> **Style:** premium, minimal, quiet, precise. Like a high-end developer-tool
> launch page or a still from a moody terminal animation. Crisp glyphs, shallow
> depth of field on the editor window, gentle bloom on the lime lights only. One
> accent colour: lime. Centred, symmetrical composition.

## Text-free variant

Generators often garble lettering. If they do, generate without text and add the
headline afterwards in Figma or Photopea (Geist Semibold, 64 px, tracking -2.8;
the second line in Geist Mono, 40 px, #a2a2aa):

> Same scene as above, **with no text, letters or words anywhere**. Leave the
> lower third of the frame as calm dark space with the lime glow, for a headline
> to be added later.

## Midjourney short form

```text
cinematic 2:1 hero banner, near-black charcoal void, faint film grain, soft lime #c6f36b glow from below, centred small friendly creature made entirely of glowing monospace ASCII characters, rounded box body with round feet, shaded by character density, code symbols { } < > ; = in mid-tones, dense # @ % $ core, off-white lit side fading to slate blue shadow, thin lime rim light, two vertical glowing lime block-cursor eyes, glowing lime underscore mouth, thin antenna with blooming lime light tip, dim dotted floor shadow, standing on the edge of a minimal dark rounded code editor window with two coloured text cursors (lime and coral) and name tags, premium developer tool aesthetic, minimal, quiet, crisp glyphs, shallow depth of field, single lime accent --ar 2:1 --style raw --no text, letters, robot, circuit board, neon, rainbow, people, laptop, 3D render, cartoon outline
```

## Negative prompt

For generators with a separate negative field:

```text
3D render, plastic, vector cartoon, outline drawing, robot, android, arms, hands, hat, speech bubble, circuit board, Matrix rain, green digital rain, neon cyberpunk, rainbow, purple gradient, blue gradient, stock photo, people, laptop, office, busy dashboard, cluttered, multiple creatures, watermark, signature, blurry glyphs, misspelled text, extra text
```

## Variations to try

1. **Two cursors.** Coco in the centre, with two tiny cursors (lime and coral)
   drawing glowing lines of code towards each other on either side, meeting
   below him.
2. **Wake-up moment.** Coco mid-hop, eyes as `^ ^`, a small burst of glowing
   code glyphs `{ } < > ;` rising from his head.
3. **Minimal.** Coco alone and larger, the floor-shadow line and the glow only,
   no window. Best if the headline will be added afterwards.

## Choosing the result

Pick the version where:

- [ ] Coco is clearly **made of characters** (zoom in: glyphs, not smooth
      shapes)
- [ ] His eyes read as **two vertical cursors** and his mouth as an
      **underscore**
- [ ] Lime appears only on the eyes, mouth, antenna light, rim and glow
- [ ] He's centred, with space around him
- [ ] It still reads at 600 px wide (the README width on most screens)
- [ ] Any text is spelt exactly right, or there's none
