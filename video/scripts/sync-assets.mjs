// Copies brand assets from the main repo into public/, so the video always
// uses what's in docs/ and the app's own fonts. Runs before studio and render.
import { cpSync, mkdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const out = new URL("../public/brand/", import.meta.url);
mkdirSync(out, { recursive: true });

const files = {
  "node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2":
    "geist.woff2",
  "node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2":
    "geist-mono.woff2",
  "docs/screenshots/welcome-dark.jpg": "welcome-dark.jpg",
  "docs/screenshots/lock-dark.jpg": "lock-dark.jpg",
  "docs/screenshots/editor-dark.jpg": "editor-dark.jpg",
  "docs/brand/logo-mark.svg": "logo-mark.svg",
};
for (const [from, to] of Object.entries(files)) {
  cpSync(new URL(from, root), new URL(to, out));
  console.log(`synced ${to}`);
}
