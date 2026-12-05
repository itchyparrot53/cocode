import { Audio } from "@remotion/media";
import { whip } from "@remotion/sfx";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

import { C, EASE, MONO, hash } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import { Coco } from "../components/Coco";
import { LogoMark, Wordmark } from "../components/Ui";

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;
const COLS = 44;
const FONT = 15;

/** Coco hops, then the logo and where to find CoCode. */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const hopAt = 22;
  const hopT = (frame - hopAt) / 15;
  const hop = hopT > 0 && hopT < 1 ? Math.sin(Math.PI * hopT) : 0;
  const s = (frame - hopAt) / 32;
  const sparks =
    s > 0 && s < 1.3
      ? Array.from({ length: 9 }, (_, k) => {
          const angle = -Math.PI / 2 + (k - 4) * 0.3;
          return {
            x: Math.cos(angle) * (0.75 + hash(k, 3) * 0.3) * s,
            y:
              -0.35 +
              Math.sin(angle) * (1.15 + hash(k, 4) * 0.3) * s +
              1.3 * s * s,
            ch: "{}<>;=()/*"[k],
            a: 1 - s / 1.3,
          };
        })
      : [];
  const logo = interpolate(frame, [44, 66], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const sub = interpolate(frame, [58, 78], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const url = interpolate(frame, [70, 90], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const enter = interpolate(frame, [0, 16], [0, 1], clampOpts);
  const cocoW = COLS * FONT * 0.6;

  return (
    <AbsoluteFill>
      <Backdrop glow={1.2} />
      <div
        style={{
          position: "absolute",
          left: 960 - cocoW / 2,
          top: 140,
          opacity: enter,
        }}
      >
        <Coco
          cols={COLS}
          fontSize={FONT}
          mood={frame >= hopAt - 6 && frame < hopAt + 60 ? "happy" : "idle"}
          hop={hop}
          sparks={sparks}
          lookY={-0.2}
          lookX={Math.sin(frame / 30) * 0.3}
        />
      </div>
      <AbsoluteFill style={{ alignItems: "center", top: 640 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 30,
            opacity: logo,
            translate: `0px ${(1 - logo) * 24}px`,
          }}
        >
          <LogoMark size={118} />
          <Wordmark size={128} />
        </div>
        <div
          style={{
            marginTop: 40,
            fontFamily: MONO,
            fontSize: 52,
            letterSpacing: -3.4,
            color: C.muted,
            opacity: sub,
          }}
        >
          Open source. Self-hosted.
        </div>
        <div
          style={{
            marginTop: 28,
            fontFamily: MONO,
            fontSize: 30,
            color: C.faint,
            opacity: url,
          }}
        >
          github.com/itchyparrot53/cocode
        </div>
      </AbsoluteFill>
      <Sequence from={hopAt}>
        <Audio src={whip} volume={0.24} />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
};
