// bubbles.js — what riding over the river's bubbles leads to. Nothing in the game says so.
// Every hundred plays a soft note, a little higher each time, and after six a visitor turns
// up. The more you have ever ridden over, the more kinds there are. Visitors never touch
// the boat or the score. No DOM and no Three.js: tests/river-run-bubbles.test.mjs checks it.

export const NOTE_EVERY = 100;
export const VISIT_EVERY = 600;       // about half a minute of river
export const NOTES = ['C5', 'D5', 'E5', 'G5', 'A5'];
export const VISITORS = [
  { id: 'fish', from: 0 },
  { id: 'bigBubbles', from: 2500 },
  { id: 'ducks', from: 6000 },
  { id: 'whale', from: 12000 }
];

/** `before`: ridden over in earlier runs. `met`: ids of the visitors seen before. */
export const newRide = (before = 0, met = []) => ({ before, count: 0, met: new Set(met), last: null, due: false });

/** One more bubble. Returns a note to play, or null. A visitor that is due waits in `ride.due`. */
export function rideOver(ride) {
  ride.count++;
  if (ride.count % VISIT_EVERY === 0) ride.due = true;
  else if (ride.count % NOTE_EVERY === 0) return NOTES[ride.count / NOTE_EVERY % (VISIT_EVERY / NOTE_EVERY) - 1];
  return null;
}

/** Who comes now: someone new if there is one, otherwise anyone but the last. */
export function nextVisitor(ride, random = Math.random) {
  ride.due = false;
  const known = VISITORS.filter(v => ride.before + ride.count >= v.from).map(v => v.id);
  const others = known.filter(id => id !== ride.last);
  const id = known.find(v => !ride.met.has(v)) || others[Math.floor(random() * others.length)] || known[0];
  ride.met.add(id);
  return ride.last = id;
}
