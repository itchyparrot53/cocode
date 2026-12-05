import { Audio } from "@remotion/media";
import { mouseClick } from "@remotion/sfx";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

import { EASE } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import { BrowserFrame, Caption, Pointer, Screenshot } from "../components/Ui";

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

// The real welcome page, with the New pad button at (35.5%, 89.8%).
const FRAME_W = 1440;
const IMAGE_H = FRAME_W * (1500 / 2400);
const LEFT = (1920 - FRAME_W) / 2;
const TOP = 250;
const BAR = 52;

export const OpenPad: React.FC = () => {
  const frame = useCurrentFrame();
  // Scroll only as far as the page still fills the window.
  const pan = interpolate(frame, [0, 55], [0, 170], {
    ...clampOpts,
    easing: EASE,
  });
  const button = {
    x: LEFT + 0.355 * FRAME_W,
    y: TOP + BAR + 0.898 * IMAGE_H - pan,
  };
  const travel = interpolate(frame, [18, 60], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const pointer = {
    x: interpolate(travel, [0, 1], [1450, button.x + 6]),
    y: interpolate(travel, [0, 1], [930, button.y + 8]),
  };
  const pressed = interpolate(frame, [66, 82], [0, 1], clampOpts);
  const push = interpolate(frame, [70, 120], [1, 1.07], {
    ...clampOpts,
    easing: EASE,
  });
  const enter = interpolate(frame, [0, 20], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });

  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", top: 96 }}>
        <Caption text="Open a pad." from={4} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          scale: String(push),
          transformOrigin: `${button.x}px ${button.y}px`,
          opacity: enter,
          translate: `0px ${(1 - enter) * 40}px`,
        }}
      >
        <div style={{ position: "absolute", left: LEFT, top: TOP }}>
          <BrowserFrame width={FRAME_W} height={780} url="your-server.dev">
            <Screenshot
              src="welcome-dark.jpg"
              style={{ translate: `0px ${-pan}px` }}
            />
          </BrowserFrame>
        </div>
        <Pointer x={pointer.x} y={pointer.y} pressed={pressed} />
      </AbsoluteFill>
      <Sequence from={66}>
        <Audio src={mouseClick} volume={1.0} />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
};
