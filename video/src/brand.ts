/**
 * Tokens from docs/brand/BRAND.md. Change the brand there first, then here.
 */
import { loadFont } from "@remotion/fonts";
import { Easing, staticFile } from "remotion";

export const C = {
  canvas: "#0f0f11",
  surface: "#141417",
  raised: "#1b1b1f",
  line: "#27272c",
  fg: "#ececea",
  muted: "#a2a2aa",
  faint: "#6e6e76",
  lime: "#c6f36b",
  ink: "#17171b",
  // Collaborator colours: people only, never decoration.
  coral: "#f0997b",
  green: "hsl(145, 70%, 62%)",
  // Syntax colours from the app's dark editor theme.
  string: "#bfe873",
  number: "#e6a472",
  type: "#8ebbd0",
  comment: "#6e6e76",
  delimiter: "#8a8a92",
};

export const SANS = "Geist, sans-serif";
export const MONO = "'Geist Mono', monospace";

/** The brand's motion curve: short and eased. */
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);

export const fontsReady = Promise.all([
  loadFont({
    family: "Geist",
    url: staticFile("brand/geist.woff2"),
    weight: "100 900",
  }),
  loadFont({
    family: "Geist Mono",
    url: staticFile("brand/geist-mono.woff2"),
    weight: "100 900",
  }),
]);

/** Deterministic noise in 0..1, so every render is identical. */
export function hash(x: number, y: number, z = 0) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
