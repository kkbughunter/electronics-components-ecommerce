import test from "node:test";
import assert from "node:assert/strict";
import { createFlake, flakeCount, resizeField, stepFlakes } from "./snowfield.js";

const seeded = (seed = 7) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test("flake count follows the screen size within limits", () => {
  assert.equal(flakeCount(390, 844), 36);
  assert.equal(flakeCount(1366, 768), 87);
  assert.equal(flakeCount(3840, 2160), 170);
});

test("flakes fall, sway within the screen and come back in at the top", () => {
  const random = seeded();
  const flakes = Array.from({ length: 50 }, () => createFlake(800, 600, random, true));
  for (const flake of flakes) assert.ok(flake.y >= 0 && flake.y <= 600 && flake.x >= 0 && flake.x <= 800);
  const startY = flakes.map((flake) => flake.y);
  stepFlakes(flakes, 0.05, 800, 600, 0, random);
  flakes.forEach((flake, index) => assert.ok(flake.y > startY[index] || flake.y < 0));
  for (let frame = 0; frame < 2000; frame += 1) stepFlakes(flakes, 0.05, 800, 600, 6, random);
  for (const flake of flakes) {
    assert.ok(flake.y <= 600 + flake.radius, "flake stays on or above the bottom edge");
    assert.ok(flake.x >= -20 && flake.x <= 820, "flake wraps sideways");
  }
});

test("resizing keeps falling flakes and adds or drops the difference", () => {
  const random = seeded(3);
  const flakes = Array.from({ length: 10 }, () => createFlake(400, 400, random, true));
  const grown = resizeField(flakes, 14, 400, 400, random);
  assert.equal(grown.length, 14);
  assert.equal(grown[0], flakes[0]);
  assert.equal(resizeField(grown, 4, 400, 400, random).length, 4);
});
