// The Pongal petal shower as a canvas scene (see ../../effects/sceneLoop.js): drawn by a worker, or on
// the page where the browser cannot draw in a worker.
import { makeCanvas } from "../../effects/sceneLoop";
import { createPetal, petalCount, resizePetals, stepPetals, tumble } from "./petalfield";

const SPRITE = 64;
// Marigold yellow, marigold orange, rose pink and jasmine white (outlined so it shows on the cream page).
const PETAL_COLOURS = [
  ["#fde047", "#f59e0b", null],
  ["#fdba74", "#ea580c", null],
  ["#fbcfe8", "#db2777", null],
  ["#ffffff", "#fef3c7", "rgba(180, 140, 80, 0.55)"],
];

function makePetalSprite([light, deep, outline]) {
  const sprite = makeCanvas(SPRITE, SPRITE);
  const g = sprite.getContext("2d");
  const fill = g.createLinearGradient(0, 4, 0, 60);
  fill.addColorStop(0, light);
  fill.addColorStop(1, deep);
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(48, 18, 50, 42, 32, 60);
  g.bezierCurveTo(14, 42, 16, 18, 32, 4);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = 2.5;
    g.stroke();
  }
  g.strokeStyle = "rgba(255, 255, 255, 0.45)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(32, 12);
  g.quadraticCurveTo(35, 34, 32, 52);
  g.stroke();
  return sprite;
}

/** Marigold, rose and jasmine petals drifting and tumbling down the screen. */
export function createPetalScene() {
  const sprites = PETAL_COLOURS.map(makePetalSprite);
  let petals = [];
  let width = 0;
  let height = 0;
  let clock = 0;

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      const count = petalCount(width, height);
      petals = petals.length
        ? resizePetals(petals, count, width, height)
        : Array.from({ length: count }, () => createPetal(width, height, Math.random, true));
    },
    step(seconds) {
      clock += seconds;
      stepPetals(petals, seconds, width, height, Math.sin(clock * 0.09) * 10);
    },
    draw(context, scale) {
      for (const petal of petals) {
        const cos = Math.cos(petal.angle) * scale;
        const sin = Math.sin(petal.angle) * scale;
        const squash = tumble(petal.flip);
        context.globalAlpha = petal.opacity;
        context.setTransform(cos, sin, -sin * squash, cos * squash, petal.x * scale, petal.y * scale);
        context.drawImage(sprites[petal.kind], -petal.size * 0.55, -petal.size, petal.size * 1.1, petal.size * 2);
      }
    },
  };
}
