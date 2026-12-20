// Falling-snow simulation, free of the DOM so it can be tested with `node --test`.

const MAX_FLAKES = 170;
const MIN_FLAKES = 36;
const AREA_PER_FLAKE = 12000;
const CRYSTAL_SHARE = 0.1;

/** How many flakes to keep on screen: scales with the viewport, bounded for phones and big monitors. */
export const flakeCount = (width, height) =>
  Math.round(Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, (width * height) / AREA_PER_FLAKE)));

/**
 * A new flake. `depth` (0 far .. 1 near) makes nearer flakes bigger, faster and brighter.
 * New flakes start above the top edge unless `anywhere`, used to fill the first frame.
 */
export function createFlake(width, height, random = Math.random, anywhere = false) {
  const depth = random();
  const crystal = random() < CRYSTAL_SHARE;
  const radius = crystal ? 4.5 + depth * 4 : 0.9 + depth * 2.4;
  return {
    x: random() * width,
    y: anywhere ? random() * height : -radius - random() * 60,
    radius,
    crystal,
    speed: 16 + depth * 44,
    sway: 0.4 + random() * 0.9,
    swaySpeed: 0.4 + random() * 0.7,
    phase: random() * Math.PI * 2,
    angle: random() * Math.PI * 2,
    spin: (random() - 0.5) * 0.9,
    opacity: 0.55 + depth * 0.45,
  };
}

/** Moves every flake on by `seconds`; flakes that leave the bottom come back in at the top. */
export function stepFlakes(flakes, seconds, width, height, wind = 0, random = Math.random) {
  for (const flake of flakes) {
    flake.phase += flake.swaySpeed * seconds;
    flake.y += flake.speed * seconds;
    flake.x += (Math.cos(flake.phase) * flake.sway * 18 + wind) * seconds;
    flake.angle += flake.spin * seconds;
    if (flake.y - flake.radius > height) Object.assign(flake, createFlake(width, height, random));
    if (flake.x < -20) flake.x += width + 40;
    else if (flake.x > width + 20) flake.x -= width + 40;
  }
  return flakes;
}

/** Grows or shrinks the field to `count` flakes, keeping the ones already falling. */
export function resizeField(flakes, count, width, height, random = Math.random) {
  const next = flakes.slice(0, count);
  while (next.length < count) next.push(createFlake(width, height, random, true));
  return next;
}
