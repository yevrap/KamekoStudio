// house.js — clearing the house in Hidden Object: six rooms, a list to find in each,
// one clock for all of it, and something to take along between rooms. No DOM, so
// tests/hidden-object-house.test.mjs can check it in Node. gameplay.js plays it.

/**
 * `round` is how fast things move, by the rounds of Endless. `bounce`: off each other.
 * `fade`: how long (ms) they stay hidden. `draft`: they are all carried one way.
 */
export const ROOMS = [
    { id: 'attic', name: 'Attic', things: 2, round: 1 },
    { id: 'bedroom', name: 'Bedroom', things: 3, round: 4, hint: 'Everything moves faster.' },
    { id: 'kitchen', name: 'Kitchen', things: 3, round: 5, bounce: true, hint: 'Things bounce off each other.' },
    { id: 'cellar', name: 'Cellar', things: 4, round: 4, fade: 700, hint: 'It is dark: things fade in and out.' },
    { id: 'greenhouse', name: 'Greenhouse', things: 4, round: 7, draft: true, hint: 'A draft carries everything along.' },
    { id: 'garden', name: 'Garden', things: 5, round: 7, bounce: true, fade: 600, hint: 'The last one. They bounce and they fade.' }
];
export const THINGS_IN_ALL = ROOMS.reduce((sum, room) => sum + room.things, 0);

export const START_MS = 45000;
export const ROOM_MS = 20000;      // more time, at every door
export const WRONG_MS = 2000;      // what a wrong tap costs
export const START_HINTS = 2;
export const CROWD = 25;

/** What to pick from between rooms. `once`: it lasts, so it is offered only until it is taken. */
export const PERKS = {
    time: { name: '15 more seconds', hint: 'On the clock right away' },
    hints: { name: '2 more hints', hint: 'Each circles one thing' },
    tidy: { name: 'Tidier rooms', hint: '6 fewer things, in every room', once: true },
    steady: { name: 'Steady hand', hint: 'Wrong taps cost no time', once: true }
};

/** Each house after the first is 8% faster and gives a little less time, up to a limit. */
export const housePace = house => Math.min(1 + 0.08 * (Math.max(1, house) - 1), 1.6);
const doorMs = house => Math.round(ROOM_MS / Math.min(housePace(house), 1.4));

function draw(from, count, random) {
    const left = [...from];
    return Array.from({ length: Math.min(count, left.length) }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

export function newHouse(number, names, random = Math.random) {
    // Nothing is looked for twice in one house.
    const all = draw(names, THINGS_IN_ALL, random);
    return {
        number: Math.max(1, number), at: 0, msLeft: START_MS, hints: START_HINTS, taken: [], found: [],
        lists: ROOMS.map(room => all.splice(0, room.things))
    };
}

export const roomOf = house => ROOMS[house.at];
export const listOf = house => house.lists[house.at];
export const leftOf = house => listOf(house).filter(name => !house.found.includes(name));
export const crowdOf = house => CROWD - (house.taken.includes('tidy') ? 6 : 0);

/** One thing from the list is found. Returns 'more', 'room' (its list is done) or 'house' (all of them are). */
export function find(house, name) {
    if (!leftOf(house).includes(name)) return null;
    house.found.push(name);
    if (leftOf(house).length) return 'more';
    return house.at === ROOMS.length - 1 ? 'house' : 'room';
}

/** What a wrong tap cost, in ms. */
export function wrongTap(house) {
    if (house.taken.includes('steady')) return 0;
    house.msLeft = Math.max(0, house.msLeft - WRONG_MS);
    return WRONG_MS;
}

/** Runs the clock. True when the time is up. */
export function pass(house, ms) {
    house.msLeft = Math.max(0, house.msLeft - ms);
    return house.msLeft === 0;
}

export function useHint(house) {
    if (house.hints < 1) return false;
    house.hints--;
    return true;
}

/** Two different things to take along, chosen when a room is done. */
export const offer = (house, random = Math.random) =>
    draw(Object.keys(PERKS).filter(id => !PERKS[id].once || !house.taken.includes(id)), 2, random);

/** Through the door with one of them: the next room begins, with more time. */
export function enterNext(house, perk) {
    house.taken.push(perk);
    if (perk === 'time') house.msLeft += 15000;
    if (perk === 'hints') house.hints += 2;
    house.msLeft += doorMs(house.number);
    house.at++;
}

/** For the bar at the top: how full each room is, 0 to 1. */
export const progress = house => house.lists.map(list => list.filter(name => house.found.includes(name)).length / list.length);

export const readHouse = saved => Math.max(1, parseInt(saved, 10) || 1);
