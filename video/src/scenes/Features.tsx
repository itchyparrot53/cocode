import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

import { C, EASE, MONO, SANS } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import { Screenshot } from "../components/Ui";

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const CARD_W = 540;
const CARD_H = 640;
const VISUAL_H = 430;

/** Types terminal lines one after another. */
const Terminal: React.FC<{
  lines: { text: string; tone?: "cmd" | "ok" | "dim" }[];
  start: number;
}> = ({ lines, start }) => {
  const frame = useCurrentFrame();
  let budget = Math.max(0, (frame - start) * 1.6);
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 38px",
        fontFamily: MONO,
        fontSize: 28,
        lineHeight: 1.75,
      }}
    >
      {lines.map((line, i) => {
        const n = Math.min(line.text.length, Math.floor(budget));
        budget -= line.text.length + 8;
        if (n <= 0) return null;
        const color =
          line.tone === "ok" ? C.lime : line.tone === "dim" ? C.muted : C.fg;
        return (
          <div key={i} style={{ color, whiteSpace: "pre" }}>
            {line.tone === "cmd" && <span style={{ color: C.faint }}>$ </span>}
            {line.text.slice(0, n)}
          </div>
        );
      })}
    </div>
  );
};

const Card: React.FC<{
  index: number;
  title: string;
  sub: string;
  children: React.ReactNode;
}> = ({ index, title, sub, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [index * 9, index * 9 + 24], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  return (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        borderRadius: 14,
        border: `1px solid ${C.line}`,
        backgroundColor: C.surface,
        overflow: "hidden",
        opacity: p,
        translate: `0px ${(1 - p) * 70}px`,
        boxShadow: "0 50px 100px -40px rgba(0,0,0,0.85)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          height: VISUAL_H,
          position: "relative",
          overflow: "hidden",
          borderBottom: `1px solid ${C.line}`,
          backgroundColor: C.canvas,
        }}
      >
        {children}
      </div>
      <div style={{ padding: "34px 36px" }}>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: 46,
            letterSpacing: -2,
            color: C.fg,
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontSize: 26,
            color: C.muted,
            marginTop: 14,
            lineHeight: 1.4,
          }}
        >
          {sub}
        </div>
      </div>
    </div>
  );
};

export const Features: React.FC = () => (
  <AbsoluteFill>
    <Backdrop />
    <AbsoluteFill
      style={{
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 44,
      }}
    >
      <Card
        index={0}
        title="Lock any pad."
        sub="Only a salted hash is stored. Guessing is rate-limited."
      >
        <div
          style={{
            position: "absolute",
            width: 1300,
            left: 270 - 0.59 * 1300,
            top: 215 - 0.43 * 812,
          }}
        >
          <Screenshot src="lock-dark.jpg" />
        </div>
      </Card>
      <Card
        index={1}
        title="Survives restarts."
        sub="Pads reconnect on their own. Nothing typed is lost."
      >
        <Terminal
          start={22}
          lines={[
            { text: "docker compose restart", tone: "cmd" },
            { text: "✓ cocode  restarted", tone: "ok" },
            { text: "" },
            { text: "3 people reconnected", tone: "dim" },
            { text: "0 edits lost", tone: "ok" },
          ]}
        />
      </Card>
      <Card
        index={2}
        title="One container."
        sub="About 22 MB, on your own server. No accounts."
      >
        <Terminal
          start={34}
          lines={[
            { text: "docker compose up -d", tone: "cmd" },
            { text: "✓ cocode  healthy", tone: "ok" },
            { text: "" },
            { text: "→ http://localhost:3030", tone: "dim" },
          ]}
        />
      </Card>
    </AbsoluteFill>
    <Grain />
  </AbsoluteFill>
);
