import { useEffect, useRef } from "react";
import { createPetal, petalCount, resizePetals, stepPetals, tumble } from "./petalfield";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const SPRITE = 64;
// Marigold yellow, marigold orange, rose pink and jasmine white (outlined so it shows on the cream page).
const PETAL_COLOURS = [
  ["#fde047", "#f59e0b", null],
  ["#fdba74", "#ea580c", null],
  ["#fbcfe8", "#db2777", null],
  ["#ffffff", "#fef3c7", "rgba(180, 140, 80, 0.55)"],
];

function makePetalSprite([light, deep, outline]) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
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

/** Marigold, rose and jasmine petals drifting and tumbling down the screen. Never takes clicks. */
export default function PetalShower() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return undefined;
    const motion = window.matchMedia(REDUCED_MOTION);
    const sprites = PETAL_COLOURS.map(makePetalSprite);
    let petals = [];
    let width = 0;
    let height = 0;
    let scale = 1;
    let frame = 0;
    let last = 0;
    let clock = 0;

    const resize = () => {
      scale = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      petals = petals.length
        ? resizePetals(petals, petalCount(width, height), width, height)
        : Array.from({ length: petalCount(width, height) }, () => createPetal(width, height, Math.random, true));
    };

    const draw = () => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const petal of petals) {
        const cos = Math.cos(petal.angle) * scale;
        const sin = Math.sin(petal.angle) * scale;
        const squash = tumble(petal.flip);
        context.globalAlpha = petal.opacity;
        context.setTransform(cos, sin, -sin * squash, cos * squash, petal.x * scale, petal.y * scale);
        context.drawImage(sprites[petal.kind], -petal.size * 0.55, -petal.size, petal.size * 1.1, petal.size * 2);
      }
      context.globalAlpha = 1;
    };

    const tick = (now) => {
      const seconds = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      clock += seconds;
      stepPetals(petals, seconds, width, height, Math.sin(clock * 0.09) * 10);
      draw();
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      window.cancelAnimationFrame(frame);
      if (motion.matches) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      last = performance.now();
      frame = window.requestAnimationFrame(tick);
    };

    resize();
    start();
    window.addEventListener("resize", resize);
    motion.addEventListener("change", start);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", start);
    };
  }, []);

  return <canvas ref={canvasRef} className="site-theme-petals" aria-hidden="true" />;
}
