// trail.js — the Trail's rules: six boards, each with targets to hit and then a way
// out, something to take along between boards, and an end. No page and no clock here;
// gameplay.js runs the boards.

// `ground` is how many parts of each ground the board is mixed from. `zones` are the red ones.
export const BOARDS = [
    { name: 'Meadow', targets: 3, drifters: 2, zones: false, ground: { grass: 5, water: 1 }, hint: 'Grass pulls well and glides well.' },
    { name: 'Beach', targets: 3, drifters: 2, zones: false, ground: { sand: 4, water: 2, grass: 1 }, hint: 'Sand and water slow you down.' },
    { name: 'Frozen Lake', targets: 4, drifters: 3, zones: false, ground: { ice: 6, grass: 1 }, hint: 'Nothing stops you on ice. Turn early.' },
    { name: 'Desert', targets: 4, drifters: 3, zones: true, ground: { sand: 6, grass: 1 }, hint: 'Leave the red stripes within half a second.' },
    { name: 'Thaw', targets: 5, drifters: 4, zones: true, ground: { ice: 4, water: 3 }, hint: 'Fast ice, slow water, and four drifters.' },
    { name: 'Far Shore', targets: 6, drifters: 5, zones: true, ground: { grass: 1, water: 1, ice: 1, sand: 1 }, hint: 'The last board has every ground.' }
];
export const TOTAL_TARGETS = BOARDS.reduce((sum, board) => sum + board.targets, 0);

// `once`: taking it again would do nothing.
export const PERKS = {
    spare: { name: 'A spare cube', text: 'One more crash you can take' },
    pull: { name: 'Stronger pins', text: 'They pull you a third harder', once: true },
    reach: { name: 'Long shots', text: 'You shoot from half as far again', once: true },
    fan: { name: 'Triple shot', text: 'Three shots at a time, spread out', once: true },
    calm: { name: 'Sleepy drifters', text: 'They move a third slower', once: true }
};
export const START_SPARES = 3; // a board done gives one back, up to this many
export const SAFE_MS = 2000; // after a crash, and as a board begins
export const EXIT_RADIUS = 1.1; // in cells

/** Trail 1 is the plain one; each one crossed opens a faster one. */
export const newTrail = (number = 1) => ({ number, at: 0, hits: 0, spares: START_SPARES, crashes: 0, taken: [], ms: 0 });

export const boardOf = trail => BOARDS[trail.at];
export const leftOf = trail => boardOf(trail).targets - trail.hits;
export const has = (trail, perk) => !!trail?.taken.includes(perk);

/** How fast the drifters go, against the plain 1. */
export const drifterPace = trail => Math.min(1.75, 1 + (trail.number - 1) * 0.15) * (has(trail, 'calm') ? 0.67 : 1);

/** One target hit. True when it was the board's last, so the way out opens. */
export function hit(trail) {
    trail.hits = Math.min(boardOf(trail).targets, trail.hits + 1);
    return leftOf(trail) === 0;
}

/** A crash uses up a spare cube. False when there was none left. */
export function crashed(trail) {
    trail.crashes++;
    if (trail.spares < 1) return false;
    trail.spares--;
    return true;
}

export const isLast = trail => trail.at === BOARDS.length - 1;

/** Two different things to take along, chosen when a board is done. */
export function offer(trail, random = Math.random) {
    const left = Object.keys(PERKS).filter(id => !PERKS[id].once || !has(trail, id));
    return Array.from({ length: Math.min(2, left.length) }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

export function enterNext(trail, perk) {
    if (trail.spares < START_SPARES) trail.spares++;
    if (perk) trail.taken.push(perk);
    if (perk === 'spare') trail.spares++;
    trail.at++;
    trail.hits = 0;
}

/** For the bar: how full each board's part is, 0 to 1. The way out is the last bit of it. */
export const progress = (trail, crossed = false) => BOARDS.map((board, i) =>
    i < trail.at || crossed ? 1 : i > trail.at ? 0 : trail.hits / (board.targets + 1));

/** The grounds of a board's zones, `count` of them, in the board's own mix. */
export function mixGrounds(board, count, random = Math.random) {
    const mix = Object.entries(board.ground).flatMap(([ground, parts]) => Array(parts).fill(ground));
    const zones = Array.from({ length: count }, (_, i) => mix[i % mix.length]);
    for (let i = zones.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [zones[i], zones[j]] = [zones[j], zones[i]];
    }
    return zones;
}

/** A cell for the way out: away from the edge, and on the other side of the board from `from`. */
export function placeExit(cols, rows, from) {
    return {
        x: from.x < cols / 2 ? cols - 3 : 2,
        y: from.y < rows / 2 ? rows - 3 : 2
    };
}

export const readTrail = saved => Math.max(1, parseInt(saved, 10) || 1);
