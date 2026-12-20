// Falling-petal simulation for the Pongal theme, free of the DOM so it can be tested with `node --test`.

const MAX_PETALS = 60;
const MIN_PETALS = 14;
const AREA_PER_PETAL = 26000;
export const PETAL_KINDS = 4;

/** A gentle shower: fewer petals than a snowfall, scaled to the viewport. */
export const petalCount = (width, height) =>
  Math.round(Math.min(MAX_PETALS, Math.max(MIN_PETALS, (width * height) / AREA_PER_PETAL)));

/**
 * A new petal. `depth` (0 far .. 1 near) makes nearer petals bigger and faster. `flip` drives the
 * tumbling: drawn height is cos(flip), so the petal seems to turn over as it falls.
 */
export function createPetal(width, height, random = Math.random, anywhere = false) {
  const depth = random();
  const size = 6 + depth * 7;
  return {
    x: random() * width,
    y: anywhere ? random() * height : -size - random() * 80,
    size,
    kind: Math.min(PETAL_KINDS - 1, Math.floor(random() * PETAL_KINDS)),
    speed: 20 + depth * 30,
    sway: 0.7 + random() * 0.9,
    swaySpeed: 0.5 + random() * 0.8,
    phase: random() * Math.PI * 2,
    angle: random() * Math.PI * 2,
    spin: (random() - 0.5) * 2.2,
    flip: random() * Math.PI * 2,
    flipSpeed: 1.4 + random() * 2.4,
    opacity: 0.8 + depth * 0.2,
  };
}

/** Moves every petal on by `seconds`; petals that leave the bottom drift in again from the top. */
export function stepPetals(petals, seconds, width, height, wind = 0, random = Math.random) {
  for (const petal of petals) {
    petal.phase += petal.swaySpeed * seconds;
    petal.y += petal.speed * seconds;
    petal.x += (Math.cos(petal.phase) * petal.sway * 22 + wind) * seconds;
    petal.angle += petal.spin * seconds;
    petal.flip += petal.flipSpeed * seconds;
    if (petal.y - petal.size > height) Object.assign(petal, createPetal(width, height, random));
    if (petal.x < -24) petal.x += width + 48;
    else if (petal.x > width + 24) petal.x -= width + 48;
  }
  return petals;
}

/** Grows or shrinks the shower to `count` petals, keeping the ones already falling. */
export function resizePetals(petals, count, width, height, random = Math.random) {
  const next = petals.slice(0, count);
  while (next.length < count) next.push(createPetal(width, height, random, true));
  return next;
}

/** Drawn height factor for a tumbling petal; never fully edge-on so it never vanishes. */
export const tumble = (flip) => {
  const value = Math.cos(flip);
  return Math.sign(value || 1) * Math.max(0.25, Math.abs(value));
};
