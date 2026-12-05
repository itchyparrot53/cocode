import { Composition, Folder } from "remotion";

import { EXPLAINER_DURATION, Explainer, SCENES, withFonts } from "./Explainer";
import { Features } from "./scenes/Features";
import { Intro } from "./scenes/Intro";
import { OpenPad } from "./scenes/OpenPad";
import { Outro } from "./scenes/Outro";
import { SharePad } from "./scenes/SharePad";
import { Together } from "./scenes/Together";

const HD = { width: 1920, height: 1080, fps: 30 } as const;

const IntroScene = withFonts(Intro);
const OpenScene = withFonts(OpenPad);
const ShareScene = withFonts(SharePad);
const TogetherScene = withFonts(Together);
const FeaturesScene = withFonts(Features);
const OutroScene = withFonts(Outro);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="CoCodeExplainer"
      component={Explainer}
      durationInFrames={EXPLAINER_DURATION}
      {...HD}
    />
    <Folder name="Scenes">
      <Composition
        id="Intro"
        component={IntroScene}
        durationInFrames={SCENES.intro}
        {...HD}
      />
      <Composition
        id="OpenPad"
        component={OpenScene}
        durationInFrames={SCENES.open}
        {...HD}
      />
      <Composition
        id="SharePad"
        component={ShareScene}
        durationInFrames={SCENES.share}
        {...HD}
      />
      <Composition
        id="Together"
        component={TogetherScene}
        durationInFrames={SCENES.together}
        {...HD}
      />
      <Composition
        id="Features"
        component={FeaturesScene}
        durationInFrames={SCENES.features}
        {...HD}
      />
      <Composition
        id="Outro"
        component={OutroScene}
        durationInFrames={SCENES.outro}
        {...HD}
      />
    </Folder>
  </>
);
