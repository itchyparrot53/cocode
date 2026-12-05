import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";

import { C, EASE, MONO, SANS } from "../brand";

/** The mark, from its 32-unit construction in BRAND.md. */
export const LogoMark: React.FC<{ size: number; bg?: string; fg?: string }> = ({
  size,
  bg = C.raised,
  fg = C.lime,
}) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <rect x="2" y="5" width="28" height="25" rx="9" fill={bg} />
    <circle cx="23" cy="3.6" r="2.6" fill={fg} />
    <rect x="10" y="12" width="3.6" height="8" rx="1.2" fill={fg} />
    <rect x="18.4" y="12" width="3.6" height="8" rx="1.2" fill={fg} />
    <rect x="12.5" y="23" width="7" height="2" rx="1" fill={fg} />
  </svg>
);

export const Wordmark: React.FC<{ size: number; color?: string }> = ({
  size,
  color = C.fg,
}) => (
  <span
    style={{
      fontFamily: SANS,
      fontWeight: 600,
      fontSize: size,
      letterSpacing: `${-0.045 * size}px`,
      color,
      lineHeight: 1,
    }}
  >
    CoCode
  </span>
);

/** A scene's caption: one short sentence that rises into place, then holds. */
export const Caption: React.FC<{
  text: string;
  from?: number;
  size?: number;
  mono?: boolean;
}> = ({ text, from = 0, size = 80, mono = false }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [from, from + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });
  return (
    <div
      style={{
        fontFamily: mono ? MONO : SANS,
        fontWeight: mono ? 400 : 600,
        fontSize: size,
        letterSpacing: `${(mono ? -0.07 : -0.045) * size}px`,
        lineHeight: 1,
        color: mono ? C.muted : C.fg,
        opacity: p,
        translate: `0px ${(1 - p) * 28}px`,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
};

/** Browser window with traffic lights and an address pill. */
export const BrowserFrame: React.FC<{
  width: number;
  height: number;
  url: string;
  children: React.ReactNode;
}> = ({ width, height, url, children }) => (
  <div
    style={{
      width,
      height,
      borderRadius: 14,
      border: `1px solid ${C.line}`,
      backgroundColor: C.surface,
      overflow: "hidden",
      boxShadow:
        "0 60px 120px -40px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.02)",
      display: "flex",
      flexDirection: "column",
    }}
  >
    <div
      style={{
        height: 52,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        padding: "0 20px",
        gap: 10,
        borderBottom: `1px solid ${C.line}`,
        backgroundColor: C.raised,
        position: "relative",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: 13,
            height: 13,
            borderRadius: 13,
            backgroundColor: C.line,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: "50%",
          translate: "-50% 0",
          height: 32,
          padding: "0 22px",
          borderRadius: 32,
          backgroundColor: C.canvas,
          border: `1px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          fontFamily: MONO,
          fontSize: 17,
          color: C.muted,
        }}
      >
        {url}
      </div>
    </div>
    <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
      {children}
    </div>
  </div>
);

/** A real product screenshot from docs/screenshots. */
export const Screenshot: React.FC<{
  src: string;
  style?: React.CSSProperties;
}> = ({ src, style }) => (
  <Img
    src={staticFile(`brand/${src}`)}
    style={{ display: "block", width: "100%", ...style }}
  />
);

/** macOS-style pointer, with a press ring when `pressed` > 0. */
export const Pointer: React.FC<{ x: number; y: number; pressed?: number }> = ({
  x,
  y,
  pressed = 0,
}) => (
  <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
    <div
      style={{
        position: "absolute",
        left: -34,
        top: -34,
        width: 68,
        height: 68,
        borderRadius: 68,
        border: `3px solid ${C.lime}`,
        opacity: pressed * (1 - pressed) * 4 * 0.8,
        scale: String(0.4 + pressed * 0.9),
      }}
    />
    <svg
      width="34"
      height="44"
      viewBox="0 0 17 22"
      style={{
        position: "absolute",
        left: -3,
        top: -2,
        scale: String(1 - pressed * (1 - pressed) * 0.4),
      }}
    >
      <path
        d="M1 1 L1 17 L5.2 13.2 L8 20 L11 18.7 L8.3 12.2 L14 12.2 Z"
        fill={C.fg}
        stroke={C.ink}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

/** A pill button in the app's style. */
export const Pill: React.FC<{
  label: string;
  primary?: boolean;
  size?: number;
  icon?: React.ReactNode;
}> = ({ label, primary = false, size = 1, icon }) => (
  <div
    style={{
      height: 44 * size,
      padding: `0 ${22 * size}px`,
      borderRadius: 999,
      display: "inline-flex",
      alignItems: "center",
      gap: 10 * size,
      fontFamily: SANS,
      fontWeight: 500,
      fontSize: 19 * size,
      backgroundColor: primary ? C.fg : "transparent",
      color: primary ? C.ink : C.fg,
      border: primary ? "none" : `1px solid ${C.line}`,
    }}
  >
    {icon}
    {label}
  </div>
);

/** A collaborator's avatar: their initial in their colour. */
export const Avatar: React.FC<{
  letter: string;
  color: string;
  size?: number;
}> = ({ letter, color, size = 32 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size,
      backgroundColor: color,
      color: C.ink,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: SANS,
      fontWeight: 600,
      fontSize: size * 0.45,
      boxShadow: `0 0 0 3px ${C.surface}`,
    }}
  >
    {letter}
  </div>
);

/** The live indicator: a small lime dot. */
export const LiveDot: React.FC<{ size?: number }> = ({ size = 10 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size,
      backgroundColor: C.lime,
      boxShadow: `0 0 ${size}px ${C.lime}`,
    }}
  />
);
