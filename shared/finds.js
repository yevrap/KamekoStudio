// finds.js — the small surprises you have come across. A game, or the town, says so with
//   globalThis.KamekoFinds?.found('river-ducks');
// and nothing shows: Your stats lists them later. They earn no medals and no tickets, so
// nobody has to hunt for them. shared/stats.js loads this on every page.

export const SAVE_KEY = 'small_finds';        // { id: when it was first seen }

// A new surprise gets a line here. An id that isn't listed is ignored.
export const FINDS = [
  { id: 'river-fish', name: 'Leaping fish', where: 'River Run' },
  { id: 'river-bigBubbles', name: 'Big bubbles', where: 'River Run' },
  { id: 'river-ducks', name: 'A family of ducks', where: 'River Run' },
  { id: 'river-whale', name: 'A tail in the river', where: 'River Run' },
  { id: 'durak-fan', name: 'Somebody’s nervous cards', where: 'Durak' },
  { id: 'hidden-somersault', name: 'A ticklish object', where: 'Hidden Object' },
  { id: 'dropMerge-hop', name: 'A jar that hops', where: 'Drop & Merge' },
  { id: 'lineUp-twins', name: 'Shapes that answer', where: 'Line Up' },
  { id: 'blackHole-star', name: 'A shooting star, caught', where: 'Black Hole in One' },
  { id: 'maze-hum', name: 'The core’s little tune', where: 'Maze Warden' },
  { id: 'tysiacha-fan', name: 'Somebody counting their cards', where: 'Tysiacha' },
  { id: 'town-fountain', name: 'A dancing fountain', where: 'Arcade Town' },
  { id: 'town-fireworks', name: 'Fireworks', where: 'Arcade Town' },
  { id: 'town-pond', name: 'A fish in the pond', where: 'Arcade Town' },
  { id: 'town-neighbor', name: 'A friendly neighbor', where: 'Arcade Town' },
  { id: 'town-lamp', name: 'Fireflies in a lamp', where: 'Arcade Town' },
  { id: 'town-tree', name: 'A bird in a tree', where: 'Arcade Town' },
  { id: 'town-stand', name: 'A jumping decoration', where: 'Arcade Town' },
  { id: 'town-yard', name: 'The yard behind the arcade', where: 'Arcade Town' },
  { id: 'town-stones', name: 'All eight singing stones', where: 'Arcade Town' },
  { id: 'town-roof', name: 'The arcade’s roof', where: 'Arcade Town' },
  { id: 'town-picks', name: 'All the golden picks', where: 'Arcade Town' },
  { id: 'town-cellar', name: 'The end of the cellar', where: 'Arcade Town' }
];

function read(storage) {
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
}

/** Remembers a surprise the first time it is seen. */
export function found(id, storage = localStorage, now = Date.now()) {
  if (!FINDS.some(f => f.id === id)) return;
  try {
    const saved = read(storage);
    if (saved[id]) return;
    saved[id] = now;
    storage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch { /* full or blocked: the game goes on */ }
}

/** The ones seen so far, the first one first: [{ id, name, where, when }]. */
export function finds(storage = localStorage) {
  const saved = read(storage);
  return FINDS.filter(f => saved[f.id]).map(f => ({ ...f, when: saved[f.id] })).sort((a, b) => a.when - b.when);
}

if (typeof window !== 'undefined') window.KamekoFinds = { found, finds };
