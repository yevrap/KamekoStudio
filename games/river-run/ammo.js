// ammo.js — how many shots the boat carries, and where more come from. No DOM and
// no Three.js, so tests/river-run-ammo.test.mjs can check it in Node. index.html
// draws it and reaches it through window.riverAmmo.
//
// Shots come back slowly, so an empty boat is never stuck. A crate riding down the
// river is quicker, and often sits right beside something that sinks the boat.

export const START_HOLD = 5;
export const MOST_HOLD = 13;
export const REFILL_SECONDS = 7;       // for one shot
export const CRATE_SHOTS = 3;
export const UPGRADE = 4;              // more room, from a fork
export const GOLD_UPGRADE = 2;         // more room, from a gold crate in Endless, which has no forks
export const GOLD_EVERY = 4;
export const CRATE_HALF = 0.4;
const CRATE_SECONDS = [7, 12];         // from one crate to the next

const crateWait = random => CRATE_SECONDS[0] + random() * (CRATE_SECONDS[1] - CRATE_SECONDS[0]);

export const newAmmo = (random = Math.random) => ({ left: START_HOLD, hold: START_HOLD, refill: 0, crateIn: crateWait(random), crates: 0 });

/** Takes one shot. False when there is none. */
export function spend(ammo) {
  if (ammo.left < 1) return false;
  ammo.left--;
  return true;
}

/** Runs both clocks: a shot comes back, and the next crate gets nearer. */
export function pass(ammo, seconds) {
  ammo.crateIn -= seconds;
  if (ammo.left >= ammo.hold) { ammo.refill = 0; return; }
  ammo.refill += seconds / REFILL_SECONDS;
  if (ammo.refill >= 1) { ammo.refill = 0; ammo.left++; }
}

/** Room for more shots, and all of it full. */
export function upgrade(ammo, by = UPGRADE) {
  ammo.hold = Math.min(MOST_HOLD, ammo.hold + by);
  ammo.left = ammo.hold;
  ammo.refill = 0;
}

export function pickUp(ammo, gold) {
  if (gold) upgrade(ammo, GOLD_UPGRADE);
  else ammo.left = Math.min(ammo.hold, ammo.left + CRATE_SHOTS);
}

/** Whether the crate that is due now is gold. Starts the wait for the next one. */
export function nextCrate(ammo, endless, random = Math.random) {
  ammo.crates++;
  ammo.crateIn = crateWait(random);
  return endless && ammo.hold < MOST_HOLD && ammo.crates % GOLD_EVERY === 0;
}

/**
 * Where a crate goes when `things` ({ x, half }) come down the river with it: close
 * beside one of them, or out on clear water. There is always room to take it unhurt.
 */
export function cratePlace(things, random = Math.random, edge = 6.4) {
  const clear = x => Math.abs(x) <= edge && things.every(t => Math.abs(t.x - x) >= t.half + 0.95);
  const beside = things.flatMap(t => [t.x - t.half - 1, t.x + t.half + 1]).filter(clear);
  if (beside.length && random() < 0.6) return beside[Math.floor(random() * beside.length)];
  const open = [];
  for (let x = -edge; x <= edge; x += 0.4) if (clear(x)) open.push(x);
  return open.length ? open[Math.floor(random() * open.length)] : null;
}
