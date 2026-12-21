// The frame loop behind a theme's full-screen canvas (falling snow, petals). The same loop runs inside a
// worker on an OffscreenCanvas, which keeps the browser's main thread free for opening pages, and on
// the page itself as a fallback for browsers that cannot draw in a worker.
//
// A scene is a plain object: resize(width, height) in CSS pixels, step(seconds) to move everything on,
// and draw(context, scale) where `scale` is canvas pixels per CSS pixel.

/** Seconds since the last frame, capped so a stalled tab never makes everything jump. */
export const frameSeconds = (now, last) => Math.min(0.05, Math.max(0, (now - last) / 1000));

/** A blank canvas for sprites, in a worker (OffscreenCanvas) or on the page. */
export const makeCanvas = (width, height) =>
  typeof OffscreenCanvas === "function"
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement("canvas"), { width, height });

/**
 * Drives `scene` on `canvas`. update() takes the viewport ({ width, height, scale }), `motion` (false
 * when the visitor prefers reduced motion: the canvas is cleared) and `paused` (keep the last frame).
 * `frames` is { request, cancel }: requestAnimationFrame in a window or a worker, or a timer.
 */
export function createSceneLoop(canvas, scene, frames) {
  const context = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let scale = 1;
  let running = false;
  let frame = 0;
  let last = 0;

  const clear = () => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const tick = (now) => {
    scene.step(frameSeconds(now, last));
    last = now;
    clear();
    scene.draw(context, scale);
    context.globalAlpha = 1;
    frame = frames.request(tick);
  };

  return {
    update({ width: nextWidth, height: nextHeight, scale: nextScale, motion = true, paused = false }) {
      if (nextWidth !== width || nextHeight !== height || nextScale !== scale) {
        width = nextWidth;
        height = nextHeight;
        scale = nextScale;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        scene.resize(width, height);
        // Resizing wiped the canvas: draw the current frame again even while paused.
        if (motion) scene.draw(context, scale);
        context.globalAlpha = 1;
      }
      const run = motion && !paused;
      if (!motion) clear();
      if (run === running) return;
      running = run;
      frames.cancel(frame);
      if (running) {
        last = performance.now();
        frame = frames.request(tick);
      }
    },
    stop() {
      running = false;
      frames.cancel(frame);
    },
  };
}
