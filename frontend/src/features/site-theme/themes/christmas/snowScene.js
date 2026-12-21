// Christmas falling snow as a canvas scene (see ../../effects/sceneLoop.js): drawn by a worker, or on
// the page where the browser cannot draw in a worker.
import { makeCanvas } from "../../effects/sceneLoop";
import { createFlake, flakeCount, resizeField, stepFlakes } from "./snowfield";

const SPRITE = 64;

// A soft, evenly filled ice-blue flake with a feathered edge. A white centre would vanish on the white
// store and leave a ring; this pale fill reads as snow there and still looks white over dark banners.
function makeDotSprite() {
  const sprite = makeCanvas(SPRITE, SPRITE);
  const g = sprite.getContext("2d");
  const c = SPRITE / 2;
  const ball = g.createRadialGradient(c, c, 0, c, c, c);
  ball.addColorStop(0, "rgba(222, 234, 248, 1)");
  ball.addColorStop(0.45, "rgba(204, 222, 243, 1)");
  ball.addColorStop(0.7, "rgba(178, 202, 232, 0.6)");
  ball.addColorStop(1, "rgba(178, 202, 232, 0)");
  g.fillStyle = ball;
  g.fillRect(0, 0, SPRITE, SPRITE);
  return sprite;
}

// A six-armed snow crystal, like the occasional large flake in the reference design.
function makeCrystalSprite() {
  const sprite = makeCanvas(SPRITE, SPRITE);
  const g = sprite.getContext("2d");
  const c = SPRITE / 2;
  const arm = c * 0.78;
  g.translate(c, c);
  g.strokeStyle = "#ffffff";
  g.lineCap = "round";
  g.lineWidth = 3.2;
  g.shadowColor = "rgba(60, 92, 135, 0.6)";
  g.shadowBlur = 4;
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -arm);
    g.moveTo(0, -arm * 0.55);
    g.lineTo(-arm * 0.24, -arm * 0.78);
    g.moveTo(0, -arm * 0.55);
    g.lineTo(arm * 0.24, -arm * 0.78);
    g.stroke();
    g.rotate(Math.PI / 3);
  }
  return sprite;
}

/** Soft snow dots with the occasional turning crystal. */
export function createSnowScene() {
  const dot = makeDotSprite();
  const crystal = makeCrystalSprite();
  let flakes = [];
  let width = 0;
  let height = 0;
  let clock = 0;

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      const count = flakeCount(width, height);
      flakes = flakes.length
        ? resizeField(flakes, count, width, height)
        : Array.from({ length: count }, () => createFlake(width, height, Math.random, true));
    },
    step(seconds) {
      clock += seconds;
      stepFlakes(flakes, seconds, width, height, Math.sin(clock * 0.07) * 9);
    },
    draw(context, scale) {
      context.setTransform(scale, 0, 0, scale, 0, 0);
      for (const flake of flakes) {
        context.globalAlpha = flake.opacity;
        if (flake.crystal) {
          const cos = Math.cos(flake.angle) * scale;
          const sin = Math.sin(flake.angle) * scale;
          context.setTransform(cos, sin, -sin, cos, flake.x * scale, flake.y * scale);
          context.drawImage(crystal, -flake.radius, -flake.radius, flake.radius * 2, flake.radius * 2);
          context.setTransform(scale, 0, 0, scale, 0, 0);
        } else {
          const size = flake.radius * 3.2;
          context.drawImage(dot, flake.x - size / 2, flake.y - size / 2, size, size);
        }
      }
    },
  };
}
