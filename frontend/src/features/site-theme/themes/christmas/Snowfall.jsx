import { useEffect, useRef } from "react";
import { createFlake, flakeCount, resizeField, stepFlakes } from "./snowfield";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const SPRITE = 64;

// A soft, evenly filled ice-blue flake with a feathered edge. A white centre would vanish on the white
// store and leave a ring; this pale fill reads as snow there and still looks white over dark banners.
function makeDotSprite() {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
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
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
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

/** Full-screen falling snow drawn on one canvas. Never takes clicks; stops when motion is reduced. */
export default function Snowfall() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return undefined;
    const motion = window.matchMedia(REDUCED_MOTION);
    const dot = makeDotSprite();
    const crystal = makeCrystalSprite();
    let flakes = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let clock = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      flakes = flakes.length
        ? resizeField(flakes, flakeCount(width, height), width, height)
        : Array.from({ length: flakeCount(width, height) }, () => createFlake(width, height, Math.random, true));
    };

    const draw = () => {
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      context.clearRect(0, 0, width, height);
      const scale = canvas.width / width;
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
      context.globalAlpha = 1;
    };

    const tick = (now) => {
      const seconds = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      clock += seconds;
      stepFlakes(flakes, seconds, width, height, Math.sin(clock * 0.07) * 9);
      draw();
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      window.cancelAnimationFrame(frame);
      if (motion.matches) {
        context.clearRect(0, 0, width, height);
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

  return <canvas ref={canvasRef} className="site-theme-snowfall" aria-hidden="true" />;
}
