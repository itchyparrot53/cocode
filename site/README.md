# CoCode landing site

The page at https://itchyparrot53.github.io/cocode/. Plain HTML, CSS and
JavaScript: no framework, no CDN, no analytics and no cookies. It follows the
[brand kit](../docs/brand/BRAND.md).

| Path                       | What it is                                                               |
| -------------------------- | ------------------------------------------------------------------------ |
| `index.html`               | The page                                                                 |
| `404.html`                 | Not-found page, with Coco asleep                                         |
| `styles.css`               | Brand tokens, layout and responsive rules                                |
| `main.js`                  | Menu, tabs, copy buttons, GitHub stars, reveals, two-cursor demo         |
| `src/coco.ts`              | Coco on a canvas, using the app's own renderer (`src/mascot`)            |
| `assets/coco.js`           | `src/coco.ts` bundled by `make site`. Committed, so Pages needs no build |
| `assets/shots/`            | WebP versions of `docs/screenshots`                                      |
| `assets/fonts/`            | Geist and Geist Mono, self-hosted                                        |
| `assets/video-poster.webp` | The tour video's end card                                                |

The tour video isn't stored here. The Pages workflow
(`.github/workflows/pages.yml`) copies `docs/video/cocode-explainer.mp4` into
`assets/video/` at deploy time.

## Working on it

```bash
make site-preview
```

This rebuilds the Coco bundle, copies the video in, and serves the site at
http://localhost:4173. Run `make site` after changing `src/coco.ts` or the
renderer in `src/mascot/coco.ts`, and commit `assets/coco.js`.

Pushing changes under `site/` to `main` deploys the site. They don't trigger an
image build.

## Updating screenshots

```bash
for f in docs/screenshots/*.jpg; do
  cwebp -q 80 "$f" -o "site/assets/shots/$(basename "$f" .jpg).webp"
done
```
