import { Audio } from "@remotion/media";
import { ding } from "@remotion/sfx";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

import { C, EASE, MONO, SANS, hash } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import { Coco } from "../components/Coco";
import { Avatar, Caption, LiveDot } from "../components/Ui";

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

type Typist = {
  name: string;
  color: string;
  lines: number[];
  start: number;
  rate: number;
};

const CODE = [
  "function greet(name) {",
  "  return `Hello, ${name}`;",
  "}",
  "",
  'test("greets Coco", () => {',
  '  expect(greet("Coco")).toBe("Hello, Coco");',
  "});",
];
// Two people type at once: one writes the function, the other the test.
const TYPISTS: Typist[] = [
  {
    name: "Rogue Daemon",
    color: C.lime,
    lines: [0, 1, 2],
    start: 16,
    rate: 0.62,
  },
  {
    name: "Phantom Packet",
    color: C.coral,
    lines: [4, 5, 6],
    start: 34,
    rate: 0.82,
  },
];
const KEYWORDS = new Set(["function", "return", "const"]);

/** The frame each typist finishes, found by stepping the typing model. */
const TYPING_END = TYPISTS.map((t) => {
  const total = t.lines.reduce((n, i) => n + CODE[i].length, 0);
  let f = t.start;
  while (typedAt(f, t) < total && f < 600) f++;
  return f;
});

function typedAt(frame: number, t: Typist) {
  let count = 0;
  for (let f = t.start; f < frame; f++)
    count += t.rate * (0.6 + hash(f, t.start) * 0.8);
  return count;
}

/** How many characters a typist has typed by `frame`, with human jitter. */
function typed(frame: number, t: Typist) {
  const total = t.lines.reduce((n, i) => n + CODE[i].length, 0);
  let count = 0;
  for (let f = t.start; f < frame; f++) {
    count += t.rate * (0.6 + hash(f, t.start) * 0.8);
  }
  return Math.min(total, Math.floor(count));
}

/** Splits typed characters across a typist's lines. */
function lineProgress(frame: number, t: Typist) {
  let left = typed(frame, t);
  const shown: Record<number, number> = {};
  let caret = { line: t.lines[0], col: 0 };
  for (const i of t.lines) {
    const n = Math.min(left, CODE[i].length);
    shown[i] = n;
    left -= n;
    if (n > 0 || caret.col === 0) caret = { line: i, col: n };
    if (n < CODE[i].length) break;
  }
  return {
    shown,
    caret,
    done:
      left >= 0 &&
      typed(frame, t) >= t.lines.reduce((n, i) => n + CODE[i].length, 0),
  };
}

function colorFor(token: string) {
  if (KEYWORDS.has(token)) return { color: "#f2f2ef", fontWeight: 700 };
  if (/^["`]/.test(token)) return { color: C.string, fontWeight: 400 };
  if (/^[(){};.,=>$]+$/.test(token))
    return { color: C.delimiter, fontWeight: 400 };
  return { color: "#dcdcd8", fontWeight: 400 };
}

const FONT = 30;
const LINE = 52;
const CHAR = FONT * 0.6;
const WIN = { left: 300, top: 400, width: 1320, height: 560 };
const GUTTER = 96;

export const Together: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 22], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const progress = TYPISTS.map((t) => lineProgress(frame, t));
  const shown: Record<number, number> = {
    ...progress[0].shown,
    ...progress[1].shown,
  };
  const allDone = progress.every((p) => p.done);
  const passAt = 176;
  const pass = interpolate(frame, [passAt, passAt + 14], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });

  // Coco watches whoever is typing, then celebrates when the test passes.
  const hopT = (frame - passAt) / 14;
  const hop = hopT > 0 && hopT < 1 ? Math.sin(Math.PI * hopT) : 0;
  const burstT = (frame - passAt) / 30;
  const sparks =
    burstT > 0 && burstT < 1.3
      ? Array.from({ length: 9 }, (_, k) => {
          const angle = -Math.PI / 2 + (k - 4) * 0.3;
          const s = burstT;
          return {
            x: Math.cos(angle) * (0.75 + hash(k, 1) * 0.3) * s,
            y:
              -0.35 +
              Math.sin(angle) * (1.15 + hash(k, 2) * 0.3) * s +
              1.3 * s * s,
            ch: "{}<>;=()/*"[k],
            a: 1 - s / 1.3,
          };
        })
      : [];
  const look = frame < 110 ? Math.sin(frame / 18) * 0.7 : 0.2;

  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", top: 86 }}>
        <Caption text="Code together, live." from={4} />
      </AbsoluteFill>

      {/* Coco stands on the window's top edge, his floor shadow on the frame. */}
      <div
        style={{
          position: "absolute",
          left: 960 - 108,
          top: WIN.top - 201,
          opacity: enter,
        }}
      >
        <Coco
          cols={36}
          fontSize={10}
          mood={frame >= passAt && frame < passAt + 70 ? "happy" : "idle"}
          lookX={look}
          lookY={0.3}
          hop={hop}
          sparks={sparks}
        />
      </div>

      <div
        style={{
          position: "absolute",
          ...WIN,
          borderRadius: 14,
          border: `1px solid ${C.line}`,
          backgroundColor: C.surface,
          overflow: "hidden",
          opacity: enter,
          translate: `0px ${(1 - enter) * 30}px`,
          boxShadow: "0 60px 120px -40px rgba(0,0,0,0.85)",
        }}
      >
        <div
          style={{
            height: 64,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 28px",
            borderBottom: `1px solid ${C.line}`,
            backgroundColor: C.raised,
            fontFamily: SANS,
            fontSize: 22,
            color: C.muted,
          }}
        >
          <span style={{ fontFamily: MONO, color: C.muted }}>greet.js</span>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <LiveDot /> 2 people here
            <div style={{ display: "flex" }}>
              <Avatar letter="R" color={C.green} size={34} />
              <div style={{ marginLeft: -8 }}>
                <Avatar letter="P" color={C.coral} size={34} />
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            position: "relative",
            padding: "26px 0",
            fontFamily: MONO,
            fontSize: FONT,
          }}
        >
          {CODE.map((line, i) => (
            <div
              key={i}
              style={{ height: LINE, display: "flex", alignItems: "center" }}
            >
              <span
                style={{
                  width: GUTTER - 20,
                  textAlign: "right",
                  color: C.faint,
                  fontSize: FONT * 0.8,
                }}
              >
                {i + 1}
              </span>
              <span style={{ marginLeft: 36, whiteSpace: "pre" }}>
                {(
                  line
                    .slice(0, shown[i] ?? 0)
                    .match(/`[^`]*`?|"[^"]*"?|\w+|\s+|[^\w\s]/g) ?? []
                ).map((tok, j) => (
                  <span key={j} style={colorFor(tok)}>
                    {tok}
                  </span>
                ))}
              </span>
            </div>
          ))}

          {TYPISTS.map((t, k) => {
            const { caret, done } = progress[k];
            const x = GUTTER - 20 + 36 + caret.col * CHAR;
            const y = 26 + caret.line * LINE;
            const caretOn =
              frame >= t.start && (!done || Math.floor(frame / 14) % 2 === 0);
            // Like the app, a name tag fades once its owner stops typing.
            const doneAt = TYPING_END[k];
            const tag =
              frame < t.start
                ? 0
                : interpolate(
                    frame,
                    [doneAt + 12, doneAt + 30],
                    [1, 0],
                    clampOpts,
                  );
            return (
              <div
                key={t.name}
                style={{ position: "absolute", left: x, top: y + 6 }}
              >
                <div
                  style={{
                    width: 4,
                    height: LINE - 12,
                    backgroundColor: t.color,
                    opacity: caretOn ? 1 : 0.15,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: -2,
                    top: -34,
                    padding: "3px 10px",
                    borderRadius: "6px 6px 6px 0",
                    backgroundColor: t.color,
                    color: C.ink,
                    fontFamily: SANS,
                    fontWeight: 600,
                    fontSize: 18,
                    whiteSpace: "nowrap",
                    opacity: tag,
                  }}
                >
                  {t.name}
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            position: "absolute",
            right: 28,
            bottom: 24,
            padding: "10px 20px",
            borderRadius: 999,
            border: `1px solid ${C.lime}`,
            color: C.lime,
            fontFamily: MONO,
            fontSize: 22,
            opacity: allDone ? pass : 0,
            scale: String(0.9 + pass * 0.1),
          }}
        >
          1 test passed
        </div>
      </div>

      <Sequence from={passAt}>
        <Audio src={ding} volume={0.36} />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
};
