import assert from "node:assert/strict";
import test from "node:test";
import { createSceneLoop, frameSeconds } from "./sceneLoop.js";

function fakeCanvas() {
  const calls = [];
  const context = {
    globalAlpha: 1,
    setTransform: () => {},
    clearRect: () => calls.push("clear"),
  };
  return { calls, canvas: { width: 0, height: 0, getContext: () => context } };
}

function fakeScene() {
  const scene = { sizes: [], steps: [], draws: 0 };
  scene.resize = (width, height) => scene.sizes.push([width, height]);
  scene.step = (seconds) => scene.steps.push(seconds);
  scene.draw = () => { scene.draws += 1; };
  return scene;
}

function fakeFrames() {
  const frames = { queued: new Map(), next: 1 };
  frames.request = (tick) => { frames.queued.set(frames.next, tick); return frames.next++; };
  frames.cancel = (id) => frames.queued.delete(id);
  frames.run = (now) => {
    const ticks = [...frames.queued.values()];
    frames.queued.clear();
    ticks.forEach((tick) => tick(now));
  };
  return frames;
}

const viewport = { width: 400, height: 300, scale: 2 };

test("frameSeconds caps long gaps and never goes backwards", () => {
  assert.equal(frameSeconds(1016, 1000), 0.016);
  assert.equal(frameSeconds(5000, 1000), 0.05);
  assert.equal(frameSeconds(900, 1000), 0);
});

test("the loop sizes the canvas in device pixels and draws a frame per tick", () => {
  const { canvas } = fakeCanvas();
  const scene = fakeScene();
  const frames = fakeFrames();
  const loop = createSceneLoop(canvas, scene, frames);
  loop.update(viewport);
  assert.equal(canvas.width, 800);
  assert.equal(canvas.height, 600);
  assert.deepEqual(scene.sizes, [[400, 300]]);
  assert.equal(frames.queued.size, 1);
  const drawsBefore = scene.draws;
  frames.run(performance.now() + 16);
  assert.equal(scene.steps.length, 1);
  assert.equal(scene.draws, drawsBefore + 1);
  assert.equal(frames.queued.size, 1, "asks for the next frame");
});

test("the same viewport does not resize again or start a second loop", () => {
  const { canvas } = fakeCanvas();
  const scene = fakeScene();
  const frames = fakeFrames();
  const loop = createSceneLoop(canvas, scene, frames);
  loop.update(viewport);
  loop.update({ ...viewport });
  assert.equal(scene.sizes.length, 1);
  assert.equal(frames.queued.size, 1);
});

test("paused keeps the last frame; reduced motion clears it; stop ends the loop", () => {
  const { canvas, calls } = fakeCanvas();
  const scene = fakeScene();
  const frames = fakeFrames();
  const loop = createSceneLoop(canvas, scene, frames);
  loop.update(viewport);

  loop.update({ ...viewport, paused: true });
  assert.equal(frames.queued.size, 0, "no frames while paused");
  assert.equal(calls.length, 0, "the paused frame stays on screen");

  loop.update({ ...viewport, motion: false });
  assert.equal(frames.queued.size, 0);
  assert.equal(calls.at(-1), "clear", "reduced motion clears the canvas");

  loop.update(viewport);
  assert.equal(frames.queued.size, 1, "starts again");
  loop.stop();
  assert.equal(frames.queued.size, 0);
});
