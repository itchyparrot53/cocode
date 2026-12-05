import { Audio } from "@remotion/media";
import { uiSwitch, whoosh } from "@remotion/sfx";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

import { C, EASE } from "../brand";
import { Backdrop, Grain } from "../components/Atmosphere";
import { Coco, cocoEyes } from "../components/Coco";
import { Caption } from "../components/Ui";

const COLS = 52;
const FONT = 20;
const CENTER_Y = 470;

const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** One lonely cursor, then a second, then Coco assembles around them. */
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const eyes = cocoEyes(COLS, FONT);
  const cocoW = COLS * FONT * 0.6;
  const cocoH = (COLS / 2) * FONT * 1.2;

  const blinkOn = frame < 75 ? Math.floor(frame / 15) % 2 === 0 : true;
  // The first cursor drifts from the centre to Coco's left eye.
  const move = interpolate(frame, [75, 102], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const leftX = 960 - eyes.dx * move;
  const eyeY = CENTER_Y + eyes.dy * move;
  const second = interpolate(frame, [88, 104], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const assemble = interpolate(frame, [104, 186], [0, 1], clampOpts);
  const cursorsFade = interpolate(frame, [160, 188], [1, 0], clampOpts);
  // Then Coco steps back for the title.
  const lift = interpolate(frame, [212, 250], [0, 1], {
    ...clampOpts,
    easing: EASE,
  });
  const look = frame > 190 ? Math.sin((frame - 190) / 28) * 0.5 : 0;
  // Clear the stage before the cut, so the crossfade never doubles the title.
  const exit = interpolate(frame, [268, 286], [1, 0], {
    ...clampOpts,
    easing: EASE,
  });

  const cursor = (x: number, opacity: number, scale: number) => (
    <div
      style={{
        position: "absolute",
        left: x - eyes.eyeWidth / 2,
        top: eyeY - eyes.eyeHeight / 2,
        width: eyes.eyeWidth,
        height: eyes.eyeHeight,
        borderRadius: 6,
        backgroundColor: C.lime,
        boxShadow: `0 0 40px ${C.lime}, 0 0 90px rgba(198,243,107,0.45)`,
        opacity,
        scale: String(scale),
      }}
    />
  );

  return (
    <AbsoluteFill>
      <Backdrop glow={interpolate(frame, [100, 200], [0.2, 1], clampOpts)} />

      <AbsoluteFill
        style={{
          translate: `0px ${-lift * 205}px`,
          scale: String(1 - lift * 0.42),
          opacity: exit,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 960 - cocoW / 2,
            top: CENTER_Y - cocoH / 2,
          }}
        >
          <Coco
            cols={COLS}
            fontSize={FONT}
            assemble={assemble}
            lookX={look}
            lookY={-0.1}
          />
        </div>
        {cursor(leftX, (blinkOn ? 1 : 0) * cursorsFade, 1)}
        {cursor(960 + eyes.dx, second * cursorsFade, 0.6 + second * 0.4)}
      </AbsoluteFill>

      <AbsoluteFill style={{ alignItems: "center", top: 860 }}>
        <div
          style={{ opacity: interpolate(frame, [62, 74], [1, 0], clampOpts) }}
        >
          <Caption
            text="A blinking cursor is the loneliest thing in software."
            from={14}
            size={56}
          />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 860 }}>
        <div
          style={{ opacity: interpolate(frame, [196, 210], [1, 0], clampOpts) }}
        >
          <Caption text="Until someone else's shows up." from={80} size={56} />
        </div>
      </AbsoluteFill>

      <AbsoluteFill
        style={{ alignItems: "center", top: 640, gap: 26, opacity: exit }}
      >
        <Caption text="Write code together." from={232} size={124} />
        <Caption text="Just share the link." from={244} size={124} mono />
      </AbsoluteFill>

      <Sequence from={88}>
        <Audio src={uiSwitch} volume={0.5} />
      </Sequence>
      <Sequence from={106}>
        <Audio src={whoosh} volume={0.36} />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
};
