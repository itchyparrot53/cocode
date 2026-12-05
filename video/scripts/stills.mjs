// Renders review stills at the storyboard's key moments into out/stills.
import { execFileSync } from "node:child_process";

const frames = process.argv.slice(2).map(Number);
const list = frames.length
  ? frames
  : [30, 95, 140, 200, 280, 325, 360, 470, 615, 685, 810, 955];
for (const frame of list) {
  execFileSync(
    "npx",
    [
      "remotion",
      "still",
      "CoCodeExplainer",
      `out/stills/${String(frame).padStart(4, "0")}.png`,
      `--frame=${frame}`,
      "--scale=0.5",
      "--log=error",
    ],
    { stdio: "inherit" },
  );
  console.log(`still ${frame}`);
}
