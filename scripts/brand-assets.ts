/**
 * Generates the brand kit's SVG assets from Coco's real renderer, so the art
 * in docs/brand always matches the app. Run with: npm run brand
 */
import { writeFileSync } from "node:fs";

import {
  type Cell,
  type CocoPose,
  type Mood,
  RESTING_POSE,
  renderCoco,
} from "../src/mascot/coco.ts";

const OUT = "docs/brand";

const C = {
  canvas: "#0f0f11",
  surface: "#141417",
  raised: "#1b1b1f",
  line: "#27272c",
  text: "#ececea",
  muted: "#a2a2aa",
  faint: "#6e6e76",
  lime: "#c6f36b",
  limeDeep: "#86b32e",
  paper: "#f3f3f0",
  ink: "#17171b",
};
const SANS = "Geist, Inter, ui-sans-serif, system-ui, sans-serif";
const MONO = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

type Rgb = [number, number, number];
const LIT: Rgb = [236, 236, 234];
const SHADE: Rgb = [96, 114, 150];
const ACCENT: Rgb = [198, 243, 107];
const SHADOW: Rgb = [130, 130, 138];

function colorOf(cell: Cell): string {
  if (cell.kind === "accent" || cell.kind === "face" || cell.kind === "rim") {
    return `rgb(${ACCENT.join(",")})`;
  }
  if (cell.kind === "shadow") return `rgb(${SHADOW.join(",")})`;
  const mix = LIT.map((v, i) =>
    Math.round(SHADE[i] + (v - SHADE[i]) * cell.light),
  );
  return `rgb(${mix.join(",")})`;
}

const escape = (ch: string) =>
  ch.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Coco as SVG text cells, positioned at (x, y) with the given cell size. */
function cocoSvg(
  x: number,
  y: number,
  cols: number,
  cellWidth: number,
  pose: Partial<CocoPose> = {},
): string {
  const rows = Math.round(cols / 2);
  const cells = renderCoco(cols, rows, { ...RESTING_POSE, t: 1.3, ...pose });
  const lineHeight = cellWidth * 2;
  const fontSize = cellWidth / 0.6;
  let out = `<g font-family="${MONO}" font-size="${fontSize.toFixed(2)}" font-weight="600">`;
  cells.forEach((cell, i) => {
    if (!cell || cell.a < 0.05 || cell.ch === " ") return;
    const cx = x + (i % cols) * cellWidth;
    const cy = y + Math.floor(i / cols) * lineHeight + lineHeight * 0.8;
    out += `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" fill="${colorOf(cell)}" fill-opacity="${Math.min(cell.a, 1).toFixed(2)}">${escape(cell.ch)}</text>`;
  });
  return out + "</g>";
}

function svg(width: number, height: number, body: string, label: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">\n${body}\n</svg>\n`;
}

const rect = (w: number, h: number, fill: string, r = 0) =>
  `<rect width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

/** The mark: Coco's face as a rounded terminal with cursor eyes. */
function mark(x: number, y: number, size: number, bg = C.ink, fg = C.lime) {
  const s = size / 32;
  const t = (v: number) => (v * s).toFixed(2);
  return `<g transform="translate(${x} ${y})">
  <rect x="${t(2)}" y="${t(5)}" width="${t(28)}" height="${t(25)}" rx="${t(9)}" fill="${bg}"/>
  <circle cx="${t(23)}" cy="${t(3.6)}" r="${t(2.6)}" fill="${fg}"/>
  <rect x="${t(10)}" y="${t(12)}" width="${t(3.6)}" height="${t(8)}" rx="${t(1.2)}" fill="${fg}"/>
  <rect x="${t(18.4)}" y="${t(12)}" width="${t(3.6)}" height="${t(8)}" rx="${t(1.2)}" fill="${fg}"/>
  <rect x="${t(12.5)}" y="${t(23)}" width="${t(7)}" height="${t(2)}" rx="${t(1)}" fill="${fg}"/>
</g>`;
}

const write = (name: string, contents: string) => {
  writeFileSync(`${OUT}/${name}`, contents);
  console.log(`wrote ${OUT}/${name}`);
};

// Coco, single.
write(
  "coco.svg",
  svg(
    640,
    640,
    rect(640, 640, C.canvas, 24) + cocoSvg(32, 32, 48, 12),
    "Coco, the CoCode mascot",
  ),
);

// Character sheet: four moods.
{
  const moods: [Mood, string, string, Partial<CocoPose>][] = [
    ["idle", "Idle", "Default. Looks around, blinks.", {}],
    ["happy", "Happy", "On hover and click.", { lean: 0.5, lookX: 0.6 }],
    ["guard", "Guard", "Lock screen.", {}],
    ["sleepy", "Sleepy", "Connecting, loading.", { t: 2.2 }],
  ];
  const w = 1600;
  const h = 560;
  let body = rect(w, h, C.canvas);
  moods.forEach(([mood, title, note, pose], i) => {
    const x = 40 + i * 390;
    body += `<rect x="${x}" y="40" width="350" height="480" rx="14" fill="${C.surface}" stroke="${C.line}"/>`;
    body += cocoSvg(x + 31, 60, 48, 6, { mood, ...pose });
    body += `<text x="${x + 24}" y="${450}" font-family="${SANS}" font-size="22" font-weight="600" fill="${C.text}">${title}</text>`;
    body += `<text x="${x + 24}" y="${482}" font-family="${SANS}" font-size="15" fill="${C.muted}">${note}</text>`;
  });
  write(
    "coco-moods.svg",
    svg(w, h, body, "Coco's four moods: idle, happy, guard and sleepy"),
  );
}

// Palette.
{
  const swatches: [string, string, string, string][] = [
    ["Canvas", C.canvas, "Page background (dark)", C.text],
    ["Surface", C.surface, "Editor, cards", C.text],
    ["Line", C.line, "Hairlines, borders", C.text],
    ["Text", C.text, "Primary text (dark)", C.ink],
    ["Lime", C.lime, "The one accent", C.ink],
    ["Lime deep", C.limeDeep, "Accent on light", C.ink],
    ["Paper", C.paper, "Page background (light)", C.ink],
    ["Ink", C.ink, "Primary text (light)", C.text],
  ];
  const w = 1600;
  const h = 420;
  let body = rect(w, h, C.canvas);
  swatches.forEach(([name, hex, use, fg], i) => {
    const x = 40 + i * 192;
    body += `<rect x="${x}" y="40" width="176" height="340" rx="14" fill="${hex}" stroke="${C.line}"/>`;
    body += `<text x="${x + 18}" y="300" font-family="${SANS}" font-size="20" font-weight="600" fill="${fg}">${name}</text>`;
    body += `<text x="${x + 18}" y="328" font-family="${MONO}" font-size="15" fill="${fg}" fill-opacity="0.8">${hex}</text>`;
    body += `<text x="${x + 18}" y="354" font-family="${SANS}" font-size="13" fill="${fg}" fill-opacity="0.65">${use}</text>`;
  });
  write("palette.svg", svg(w, h, body, "CoCode colour palette"));
}

// Logo: mark alone, and the lockup on dark and light.
write("logo-mark.svg", svg(256, 256, mark(0, 0, 256), "CoCode mark"));
for (const [name, bg, wordmark, markBg, markFg] of [
  ["logo-lockup-dark.svg", C.canvas, C.text, C.raised, C.lime],
  ["logo-lockup-light.svg", C.paper, C.ink, C.ink, C.lime],
] as const) {
  const body =
    rect(720, 240, bg, 24) +
    mark(64, 56, 128, markBg, markFg) +
    `<text x="228" y="148" font-family="${SANS}" font-size="84" font-weight="600" letter-spacing="-3.6" fill="${wordmark}">CoCode</text>`;
  write(name, svg(720, 240, body, "CoCode logo"));
}

// Interim README hero (2:1, also the GitHub social preview size).
{
  const w = 1280;
  const h = 640;
  let body = rect(w, h, C.canvas);
  body += `<defs><radialGradient id="glow" cx="50%" cy="100%" r="60%"><stop offset="0" stop-color="${C.lime}" stop-opacity="0.18"/><stop offset="1" stop-color="${C.lime}" stop-opacity="0"/></radialGradient></defs>`;
  body += `<rect width="${w}" height="${h}" fill="url(#glow)"/>`;
  body += cocoSvg(w / 2 - 44 * 4.5, 36, 44, 9);
  body += `<text x="${w / 2}" y="${h - 110}" text-anchor="middle" font-family="${SANS}" font-size="64" font-weight="600" letter-spacing="-2.8" fill="${C.text}">Write code together.</text>`;
  body += `<text x="${w / 2}" y="${h - 50}" text-anchor="middle" font-family="${MONO}" font-size="40" letter-spacing="-2.4" fill="${C.muted}">Just share the link.</text>`;
  write(
    "readme-hero.svg",
    svg(w, h, body, "CoCode: write code together, just share the link"),
  );
}
