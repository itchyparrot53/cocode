// fx-03: a lime play button over the poster; the browser's controls appear
// once the tour plays. Without this script the video keeps its controls.
import { $ } from "./util";

const frame = $("[data-video]");
const video = frame?.querySelector("video");
const play = frame ? $<HTMLButtonElement>("[data-play]", frame) : null;

if (frame && video && play) {
  video.controls = false;
  play.hidden = false;
  const start = () => {
    play.hidden = true;
    video.controls = true;
    // The soundtrack isn't the point; start muted. Controls can unmute.
    video.muted = true;
    video.play().catch(() => {});
  };
  play.addEventListener("click", start);
  video.addEventListener("click", () => {
    if (!video.controls) start();
  });
  video.addEventListener("play", () => {
    play.hidden = true;
    video.controls = true;
  });
}
