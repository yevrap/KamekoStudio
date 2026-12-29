// The cellar under the Lab: its rooms, the doors between them and what stands in the way. No
// drawing, so tests can check it. town.js asks it where you can walk; cellar-rules.js has the
// fighting and cellar.js draws it. Units are meters; north is -z, further in.

export const CELLAR = { x: 460, eyes: 7 };      // too far from the town to see, like the Lab

const room = (name, x, z, w, d, foes = [], more = {}) => ({ name, x: CELLAR.x + x, z, w, d, foes, barrels: [], jars: [], ...more });
const at = (x, z) => ({ x: CELLAR.x + x, z });
// foes: [kind, x, z] from the middle of the room. barrels: [x, z]. jars give hearts back.
const goo = (x, z) => ['goo', x, z], fizz = (x, z) => ['fizz', x, z];
export const CELLAR_ROOMS = [
    room('landing', 0, 0, 10, 6),
    room('goo', 0, -8, 8, 8, [goo(-1.8, -1.2), goo(1.6, -2)], { barrels: [[-3.2, 2.9], [3.2, -3.1]] }),
    room('fizz', 0, -17.5, 9, 9, [fizz(-1.8, -2.6), fizz(2.2, -2)], { barrels: [[-2, 0.6], [1.4, 1.2], [-3.7, -3.7]] }),
    room('store', 8.5, -17.5, 6, 6, [goo(0.8, -1.4), goo(1.4, 1.2)], { barrels: [[2.3, -2.3], [2.3, 2.3]], jars: [[1.2, 0]] }),
    room('both', 0, -27.5, 9, 9, [goo(-2, -1), goo(2.2, -1.6), fizz(0, -3)], { barrels: [[0, 0.6], [-3.6, 2.6]], jars: [[3.6, -3.6]] }),
    room('last', 0, -38, 11, 10, [['big', 0, -1.6]], { barrels: [[-4.6, 4], [4.6, 4], [-4.6, -4], [4.6, -4]], jars: [[4.7, 0.2]] })
];

const WIDE = 2.4;
// Each door joins two rooms: the gap in the wall between them, { a, b, x, z, w, d }.
export const CELLAR_DOORS = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]].map(([a, b]) => {
    const A = CELLAR_ROOMS[a], B = CELLAR_ROOMS[b];
    if (A.x === B.x) {
        const from = A.z - A.d / 2, to = B.z + B.d / 2;
        return { a, b, x: A.x, z: (from + to) / 2, w: WIDE, d: from - to };
    }
    const from = A.x + A.w / 2, to = B.x - B.w / 2;
    return { a, b, side: true, x: (from + to) / 2, z: A.z, w: to - from, d: WIDE };
});

// Which doors are open now, in the same order. cellar-rules.js sets them.
export const open = CELLAR_DOORS.map(() => false);

export const BARREL = 0.5;
export const barrelsOf = r => r.barrels.map(([x, z]) => ({ x: r.x + x, z: r.z + z, r: BARREL }));
export const CELLAR_THINGS = CELLAR_ROOMS.flatMap(barrelsOf);

const inside = (r, x, z, less = 0) => Math.abs(x - r.x) <= r.w / 2 - less && Math.abs(z - r.z) <= r.d / 2 - less;
export const inCellar = x => x > CELLAR.x - 20;
export const cellarFloor = (x, z) => inCellar(x) && (CELLAR_ROOMS.some(r => inside(r, x, z)) || CELLAR_DOORS.some((d, i) => open[i] && inside(d, x, z)));
export const roomAt = (x, z, less = 0) => CELLAR_ROOMS.findIndex(r => inside(r, x, z, less));
// Whether something this wide can be there, in that room, clear of its barrels.
export const fits = (r, x, z, wide) => inside(r, x, z, wide) && barrelsOf(r).every(b => Math.hypot(b.x - x, b.z - z) >= b.r + wide);

// What you can use down there, in the same form as STATIONS in town.js.
const spot = (name, x, z, sx, sz, r, high) => ({ name, room: 'cellar', ...at(x, z), r, high, stand: at(sx, sz) });
export const CELLAR_SPOTS = [
    spot('stairs', -4.2, -0.6, -3.2, 0.6, 0.9, 2.1),
    // For your hand on the right, for your side on the left: KITS and SIDES in cellar-rules.js.
    spot('weapon', 1.7, -0.9, 1.7, 0.1, 0.4, 1.9),
    spot('hammer', 3.9, -1.5, 3.4, -0.6, 0.4, 1.9),
    spot('yoyo', 3.5, 1.9, 2.6, 1.9, 0.4, 1.7),
    spot('friend', -2.3, -2, -2.2, -1.1, 0.4, 1.7),
    spot('jar', -2.8, 1.9, -1.9, 1.9, 0.4, 1.7),
    spot('chest', 0, -41.6, 0, -40.4, 0.7, 1.9)
];
export const ARRIVE = { ...at(0, 1.6), aim: at(0, -8) };
export const placesInCellar = CELLAR_THINGS.concat(CELLAR_SPOTS);
