import { useEffect, useRef } from "react";
import { createSceneLoop } from "./sceneLoop";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const pageFrames = {
  request: (tick) => window.requestAnimationFrame(tick),
  cancel: (id) => window.cancelAnimationFrame(id),
};

/**
 * Hands the canvas to a worker, which draws every frame off the main thread. Returns null when the
 * browser cannot do that (no OffscreenCanvas or module workers), so the caller draws on the page.
 */
function drawInWorker(canvas, startWorker, settings, onFailure) {
  if (typeof canvas.transferControlToOffscreen !== "function" || typeof Worker !== "function") return null;
  let worker;
  try {
    worker = startWorker();
  } catch {
    return null;
  }
  try {
    // Once the worker owns the canvas the page cannot size it any more, so start it at the right size.
    canvas.width = Math.round(settings.width * settings.scale);
    canvas.height = Math.round(settings.height * settings.scale);
    const offscreen = canvas.transferControlToOffscreen();
    worker.addEventListener("error", onFailure);
    worker.postMessage({ ...settings, canvas: offscreen }, [offscreen]);
  } catch {
    worker.terminate();
    return null;
  }
  return { update: (next) => worker.postMessage(next), stop: () => worker.terminate() };
}

/**
 * A full-screen canvas for a theme's falling snow or petals. `createScene` builds the scene (see
 * sceneLoop.js) and `startWorker` starts the theme's worker module that serves the same scene. Drawing
 * in the worker keeps page changes as quick as on the default theme; the page itself is the fallback.
 * Stops while the tab is hidden and clears with reduced motion. Never takes clicks (theme CSS).
 */
export default function ThemeCanvas({ className, createScene, startWorker }) {
  const slotRef = useRef(null);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return undefined;
    const motion = window.matchMedia(REDUCED_MOTION);
    const settings = () => ({
      width: window.innerWidth,
      height: window.innerHeight,
      scale: Math.min(window.devicePixelRatio || 1, 2),
      motion: !motion.matches,
      paused: document.hidden,
    });
    // A canvas can be handed to a worker only once, so every start (and the fallback) gets a new one.
    const addCanvas = () => {
      const canvas = document.createElement("canvas");
      canvas.className = className;
      canvas.setAttribute("aria-hidden", "true");
      slot.append(canvas);
      return canvas;
    };

    let canvas = addCanvas();
    let painter = null;
    const drawOnPage = () => {
      painter?.stop();
      canvas.remove();
      canvas = addCanvas();
      painter = createSceneLoop(canvas, createScene(), pageFrames);
      painter.update(settings());
    };
    painter = drawInWorker(canvas, startWorker, settings(), drawOnPage);
    if (!painter) drawOnPage();

    const update = () => painter.update(settings());
    window.addEventListener("resize", update);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("resize", update);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      painter.stop();
      canvas.remove();
    };
  }, [className, createScene, startWorker]);

  return <span ref={slotRef} style={{ display: "contents" }} aria-hidden="true" />;
}
