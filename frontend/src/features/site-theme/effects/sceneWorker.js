// Worker side of ThemeCanvas: receives the OffscreenCanvas once, then viewport and motion updates, and
// draws the scene here so the page's main thread never spends a frame on it.
import { createSceneLoop } from "./sceneLoop";

const FRAME_MS = 1000 / 60;

// Workers in Chromium and Firefox have requestAnimationFrame; elsewhere fall back to a timer.
const frames = typeof self.requestAnimationFrame === "function"
  ? { request: (tick) => self.requestAnimationFrame(tick), cancel: (id) => self.cancelAnimationFrame(id) }
  : { request: (tick) => self.setTimeout(() => tick(performance.now()), FRAME_MS), cancel: (id) => self.clearTimeout(id) };

/** Call once from a theme's worker module with the scene it draws. */
export function serveScene(createScene) {
  let loop = null;
  self.addEventListener("message", ({ data }) => {
    if (data?.canvas) loop = createSceneLoop(data.canvas, createScene(), frames);
    loop?.update(data);
  });
}
