import { Audio } from "@remotion/media";
import { mouseClick } from "@remotion/sfx";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

import { C, EASE, MONO, SANS } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import {
  Avatar,
  Caption,
  LiveDot,
  LogoMark,
  Pill,
  Pointer,
} from "../components/Ui";

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;
const LINK = "your-server.dev/#k3Fp9a";

const LinkIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={C.ink}
    strokeWidth="2.4"
    strokeLinecap="round"
  >
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
);

/** The pad's top bar, large: click Share, the link is copied. */
export const SharePad: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 22], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const travel = interpolate(frame, [14, 44], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const pressed = interpolate(frame, [48, 62], [0, 1], clampOpts);
  const toast = interpolate(frame, [54, 74], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const chip = interpolate(frame, [56, 80], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const share = { x: 1594, y: 520 };

  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", top: 96 }}>
        <Caption text="Send the link." from={4} />
      </AbsoluteFill>

      <div
        style={{
          position: "absolute",
          left: 210,
          top: 470,
          width: 1500,
          height: 100,
          padding: "0 36px",
          borderRadius: 14,
          border: `1px solid ${C.line}`,
          backgroundColor: C.surface,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: enter,
          translate: `0px ${(1 - enter) * 30}px`,
          boxShadow: "0 50px 100px -40px rgba(0,0,0,0.8)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <LogoMark size={44} />
          <span
            style={{
              fontFamily: SANS,
              fontWeight: 600,
              fontSize: 30,
              color: C.fg,
              letterSpacing: -1.2,
            }}
          >
            CoCode
          </span>
          <span style={{ color: C.faint, fontSize: 30 }}>/</span>
          <span style={{ fontFamily: MONO, fontSize: 26, color: C.muted }}>
            k3Fp9a
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontFamily: SANS,
              fontSize: 22,
              color: C.muted,
            }}
          >
            <LiveDot /> Live
          </div>
          <Avatar letter="R" color={C.green} size={40} />
          <div style={{ scale: String(1 - pressed * (1 - pressed) * 0.3) }}>
            <Pill label="Share" primary size={1.25} icon={<LinkIcon />} />
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 960,
          top: 400 - chip * 40,
          translate: "-50% 0",
          opacity: chip,
          padding: "16px 30px",
          borderRadius: 999,
          border: `1px solid ${C.lime}`,
          backgroundColor: C.raised,
          fontFamily: MONO,
          fontSize: 30,
          color: C.fg,
          boxShadow: `0 0 40px rgba(198,243,107,0.18)`,
        }}
      >
        {LINK}
      </div>

      <div
        style={{
          position: "absolute",
          left: 960,
          top: 760 + (1 - toast) * 60,
          translate: "-50% 0",
          opacity: toast,
          width: 620,
          padding: "26px 30px",
          borderRadius: 14,
          backgroundColor: C.fg,
          color: C.ink,
          display: "flex",
          gap: 18,
          alignItems: "flex-start",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.6)",
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 30,
            backgroundColor: C.lime,
            flexShrink: 0,
            marginTop: 2,
          }}
        />
        <div style={{ fontFamily: SANS }}>
          <div style={{ fontWeight: 600, fontSize: 28 }}>Link copied</div>
          <div style={{ fontSize: 24, opacity: 0.75, marginTop: 6 }}>
            Anyone with this link can edit the pad.
          </div>
        </div>
      </div>

      <Pointer
        x={interpolate(travel, [0, 1], [1700, share.x])}
        y={interpolate(travel, [0, 1], [900, share.y])}
        pressed={pressed}
      />
      <Sequence from={48}>
        <Audio src={mouseClick} volume={1.0} />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
};
