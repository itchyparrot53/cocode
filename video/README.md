# CoCode explainer video

A 34-second explainer built with [Remotion](https://www.remotion.dev) from the
[brand kit](../docs/brand/BRAND.md). Coco is drawn by the app's own renderer
(`src/mascot/coco.ts`), the colours and type come from the brand tokens, and the
product shots are the real screenshots in `docs/screenshots`.

| Scene         | What it shows                                                              |
| ------------- | -------------------------------------------------------------------------- |
| Intro         | One lonely cursor, a second one arrives, and Coco assembles around them    |
| Open a pad    | The real welcome page; the pointer clicks New pad                          |
| Send the link | Share copies the link                                                      |
| Code together | Two people type at once with live name tags; the test passes and Coco hops |
| Features      | Password locks, surviving restarts, one container                          |
| Outro         | Logo, "Open source. Self-hosted." and the repo                             |

## Commands

```bash
npm install
npm run dev            # preview in Remotion Studio
npm run render:stills  # review stills at the key moments, in out/stills
npm run render         # full 1080p master, in out/cocode-explainer.mp4
```

Every command first copies the fonts and screenshots it needs from the main
repo (`npm run assets`), so update the brand or screenshots there.

## Notes

- All motion is driven by the frame number, so every render is identical.
- Sound effects come from Remotion's built-in library (`@remotion/sfx`).
- Remotion is free for individuals and companies of up to three people. See
  [remotion.dev/license](https://www.remotion.dev/license).
