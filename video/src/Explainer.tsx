import { Audio } from "@remotion/media";
import { whoosh } from "@remotion/sfx";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { useEffect, useState } from "react";
import { Sequence, continueRender, delayRender } from "remotion";

import { fontsReady } from "./brand";
import { Features } from "./scenes/Features";
import { Intro } from "./scenes/Intro";
import { OpenPad } from "./scenes/OpenPad";
import { Outro } from "./scenes/Outro";
import { SharePad } from "./scenes/SharePad";
import { Together } from "./scenes/Together";

/** Holds rendering until the brand fonts are loaded. */
export const useBrandFonts = () => {
  const [handle] = useState(() => delayRender("Loading Geist"));
  useEffect(() => {
    fontsReady.then(() => continueRender(handle));
  }, [handle]);
};

export const FADE = 15;
export const SCENES = {
  intro: 300,
  open: 120,
  share: 120,
  together: 240,
  features: 150,
  outro: 180,
};
export const EXPLAINER_DURATION =
  Object.values(SCENES).reduce((a, b) => a + b, 0) -
  FADE * (Object.keys(SCENES).length - 1);

const fadeTiming = linearTiming({ durationInFrames: FADE });

export const Explainer: React.FC = () => {
  useBrandFonts();
  // A soft whoosh as each scene hands over to the next.
  const cuts: number[] = [];
  let at = 0;
  for (const d of Object.values(SCENES).slice(0, -1)) {
    at += d - FADE;
    cuts.push(at);
  }
  return (
    <>
      <TransitionSeries>
        <TransitionSeries.Sequence name="Intro" durationInFrames={300}>
          <Intro />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={fadeTiming}
        />
        <TransitionSeries.Sequence name="Open a pad" durationInFrames={120}>
          <OpenPad />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={fadeTiming}
        />
        <TransitionSeries.Sequence name="Send the link" durationInFrames={120}>
          <SharePad />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={fadeTiming}
        />
        <TransitionSeries.Sequence name="Code together" durationInFrames={240}>
          <Together />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={fadeTiming}
        />
        <TransitionSeries.Sequence name="Features" durationInFrames={150}>
          <Features />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={fadeTiming}
        />
        <TransitionSeries.Sequence name="Outro" durationInFrames={180}>
          <Outro />
        </TransitionSeries.Sequence>
      </TransitionSeries>
      {cuts.map((cut) => (
        <Sequence key={cut} from={cut - 4} durationInFrames={40}>
          <Audio src={whoosh} volume={0.24} />
        </Sequence>
      ))}
    </>
  );
};

/** Each scene on its own, with fonts, for previewing in Studio. */
export const withFonts = (Scene: React.FC) => {
  const Wrapped: React.FC = () => {
    useBrandFonts();
    return <Scene />;
  };
  return Wrapped;
};
