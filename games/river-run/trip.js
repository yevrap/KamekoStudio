// trip.js — a trip down River Run: three stretches, a fork after each of the first
// two, and the sea. No DOM and no Three.js, so tests/river-run-trip.test.mjs can
// check it in Node. index.html draws it and reaches it through window.riverTrip.
//
// Speeds are river units per 1/60 s step, and `every` is steps between obstacles.
// +x is on the player's LEFT.

export const STRETCH_SECONDS = 38;
export const FORK_X = 4.5;            // the middle of each channel beside a fork's island
export const ISLAND = { halfWidth: 1.6, halfLength: 7 };

export const STRETCHES = {
  woods: { name: 'Woods', hint: 'Rocks and logs', speed: 0.13, every: 80 },
  canyon: { name: 'Canyon', hint: 'Logs drift from side to side', speed: 0.17, every: 72 },
  ice: { name: 'Ice', hint: 'The boat slides', speed: 0.15, every: 82, glide: true },
  rapids: { name: 'Rapids', hint: 'Find the gap in the rocks', speed: 0.22, every: 135 },
  marsh: { name: 'Marsh', hint: 'Snappers swim at you', speed: 0.18, every: 78 }
};

export const REWARDS = {
  shield: { name: 'Shield', hint: 'Takes one hit' },
  spread: { name: 'Spread', hint: 'Three shots for one' },
  ammo: { name: 'More shots', hint: 'Carry 4 more' }
};

const FORKS = [['canyon', 'ice'], ['rapids', 'marsh']];
export const STRETCH_COUNT = FORKS.length + 1;
export const ROUTE_COUNT = 2 ** FORKS.length;

/** Each river after the first is 8% faster than the one before, up to 1.6 times. */
export const riverPace = river => Math.min(1 + 0.08 * (Math.max(1, river) - 1), 1.6);

const eitherWay = (pair, random) => (random() < 0.5 ? pair : [pair[1], pair[0]]);

/** Two different rewards, in either order. */
function twoRewards(random) {
  const names = Object.keys(REWARDS);
  names.splice(Math.floor(random() * names.length), 1);
  return eitherWay(names, random);
}

/** Which stretch and which reward are on which side changes from trip to trip. */
export function newTrip(river = 1, random = Math.random) {
  return {
    river,
    route: ['woods'],
    secondsLeft: STRETCH_SECONDS,
    forks: FORKS.map(pair => {
      const [left, right] = eitherWay(pair, random);
      const [a, b] = twoRewards(random);
      return { left: { stretch: left, reward: a }, right: { stretch: right, reward: b } };
    })
  };
}

export const stretchOf = trip => trip.route[trip.route.length - 1];

/** The fork at the end of this stretch, or null when the sea is next. */
export const forkAhead = trip => trip.forks[trip.route.length - 1] || null;

/** Runs the stretch's clock. True once, when it is time for the fork or the sea. */
export function runClock(trip, seconds) {
  if (trip.secondsLeft <= 0) return false;
  trip.secondsLeft -= seconds;
  return trip.secondsLeft <= 0;
}

/** The boat went to one side of the fork: the next stretch begins. Returns { stretch, reward }. */
export function takeFork(trip, side) {
  const taken = forkAhead(trip)[side];
  trip.route.push(taken.stretch);
  trip.secondsLeft = STRETCH_SECONDS;
  return taken;
}

/** How much of the trip is behind the boat, 0 to 1. */
export function progress(trip) {
  const done = trip.route.length - Math.max(0, trip.secondsLeft) / STRETCH_SECONDS;
  return Math.min(1, done / STRETCH_COUNT);
}

export const routeId = trip => trip.route.slice(1).join('-');

/** Keeps the boat off the island: how far from the middle it has to be when it is `dz` from the island's. */
export function islandEdge(dz, boatHalfWidth = 0.5) {
  const along = Math.abs(dz) / ISLAND.halfLength;
  return along >= 1 ? 0 : ISLAND.halfWidth * Math.sqrt(1 - along * along) + boatHalfWidth;
}

/** A row of rocks across the rapids, and the gap in it. The gap is never far from the last one. */
export function rapidsRow(lastGap, random = Math.random) {
  const gap = Math.max(-5, Math.min(5, lastGap + (random() - 0.5) * 11));
  const rocks = [];
  for (let x = -6.8; x <= 6.81; x += 1.7) if (Math.abs(x - gap) > 2.5) rocks.push(x);
  return { gap, rocks };
}

/** The boat on ice: it is pulled toward where the player steers, and slides past. */
export function slide(x, speed, helm, step) {
  const next = (speed + (helm - x) * 0.018 * step) * Math.pow(0.9, step);
  return { x: x + next * step, speed: next };
}

/**
 * Watch Mode's steering: the clearest place to be, near where the boat is.
 * `things` are { x, dz, half }: where, how far ahead, and half the width.
 * `crates` are { x, dz }: worth going to when nothing is on the way or right behind.
 */
export function clearLane(boatX, things, crates = [], edge = 7, room = 1.1) {
  let best = boatX, least = Infinity;
  const safe = crates.filter(c => c.dz > -1 && c.dz < 22 && !things.some(t => t.dz > -3 && t.dz < c.dz + 5
    && t.x > Math.min(boatX, c.x) - t.half - 1.5 && t.x < Math.max(boatX, c.x) + t.half + 1.5));
  for (let x = -edge; x <= edge; x += 0.5) {
    let cost = Math.abs(x - boatX) * 0.15 + Math.abs(x) * 0.02;
    for (const t of things) {
      if (t.dz < -2.5 || t.dz > 22) continue;
      const overlap = t.half + room - Math.abs(t.x - x);
      if (overlap > 0) cost += (overlap + 0.5) * 40 / (Math.max(t.dz, 0) + 2);
    }
    for (const c of safe) if (Math.abs(c.x - x) < 0.5) cost -= 1.8;
    if (cost < least) { least = cost; best = x; }
  }
  return best;
}

/** What is saved between trips, read back defensively: { river, routes }. */
export function readSaved(river, routes) {
  let sailed = [];
  try { sailed = JSON.parse(routes || '[]'); } catch { /* a damaged save starts over */ }
  const known = FORKS[0].flatMap(a => FORKS[1].map(b => `${a}-${b}`));
  return {
    river: Math.max(1, parseInt(river, 10) || 1),
    routes: Array.isArray(sailed) ? known.filter(r => sailed.includes(r)) : []
  };
}
