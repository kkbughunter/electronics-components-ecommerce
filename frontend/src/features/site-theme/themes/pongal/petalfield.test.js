import test from "node:test";
import assert from "node:assert/strict";
import { PETAL_KINDS, createPetal, petalCount, resizePetals, stepPetals, tumble } from "./petalfield.js";

const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test("a gentle shower that scales with the screen", () => {
  assert.equal(petalCount(390, 844), 14);
  assert.equal(petalCount(1366, 768), 40);
  assert.equal(petalCount(3840, 2160), 60);
});

test("petals fall, tumble, stay on screen sideways and come back in at the top", () => {
  const random = seeded();
  const petals = Array.from({ length: 40 }, () => createPetal(800, 600, random, true));
  for (const petal of petals) {
    assert.ok(petal.kind >= 0 && petal.kind < PETAL_KINDS);
    assert.ok(petal.y >= 0 && petal.y <= 600);
  }
  const before = petals.map((petal) => ({ y: petal.y, flip: petal.flip }));
  stepPetals(petals, 0.05, 800, 600, 0, random);
  petals.forEach((petal, index) => {
    assert.ok(petal.y > before[index].y || petal.y < 0);
    assert.ok(petal.flip > before[index].flip || petal.y < 0);
  });
  for (let frame = 0; frame < 3000; frame += 1) stepPetals(petals, 0.05, 800, 600, -8, random);
  for (const petal of petals) {
    assert.ok(petal.y <= 600 + petal.size);
    assert.ok(petal.x >= -24 && petal.x <= 824);
  }
});

test("tumbling never draws a petal edge-on", () => {
  for (const flip of [0, Math.PI / 2, Math.PI, 4.7, 10]) assert.ok(Math.abs(tumble(flip)) >= 0.25);
  assert.equal(tumble(0), 1);
});

test("resizing keeps falling petals", () => {
  const random = seeded(5);
  const petals = Array.from({ length: 6 }, () => createPetal(300, 300, random, true));
  const grown = resizePetals(petals, 9, 300, 300, random);
  assert.equal(grown.length, 9);
  assert.equal(grown[0], petals[0]);
  assert.equal(resizePetals(grown, 2, 300, 300, random).length, 2);
});
