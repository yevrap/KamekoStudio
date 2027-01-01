// The town's plan and its rules, with no drawing, so tests can check them.
// Units are meters at life size. North is -z, which is up the screen.

import { LAB } from '../lab.js';
import { CELLAR_SPOTS, inCellar, cellarFloor, placesInCellar } from './cellar-plan.js';

export const PLAYER_RADIUS = 0.3;

export const START = { x: 0, z: 6 };

// label: where its name goes on the map, when not in the middle. secret: the map doesn't
// name it until you have been there.
export const PLACES = [
    { name: 'Wardrobe', x: -9.4, z: -1, reach: 1.6, sign: null, label: { x: -14.5, z: -2 } },
    { name: 'Workshop', x: 9.4, z: 5, reach: 1.6, sign: null, label: { x: 15, z: 2 } },
    { name: 'Lab', x: 15.9, z: -6, reach: 1.6, sign: null, label: { x: 20.5, z: -6 } },
    { name: 'The arcade', x: 0, z: -15, reach: 7, sign: null },
    { name: 'The square', x: 0, z: 0, reach: 8, sign: { x: 5.2, z: 8.6 }, label: { x: 0, z: 7 } },
    { name: 'The porch', x: -16, z: 20, reach: 6, sign: { x: -11.2, z: 18.2 } },
    { name: 'The garden', x: 14, z: -28.5, reach: 8, sign: { x: 11.4, z: -21.6 } },
    { name: 'The back yard', x: -7.8, z: -27.5, reach: 6.4, sign: { x: -0.4, z: -23.38 }, secret: true }
];

const ON_ROOF = { name: 'The arcade’s roof' }, DOWN = { name: 'The cellar' };

// Where your decorations stand: a low stone each (pieces.js). A key is part of the saved style.
const stand = (key, name, x, z, turn = 0) => ({ key, name, x, z, r: 0.9, turn });
export const STANDS = [
    stand('standLeft', 'Arcade, left', -5.2, -6.7, 0.25),
    stand('standRight', 'Arcade, right', 5.2, -6.7, -0.25),
    stand('standPorch', 'Porch', -15.4, 22.6),
    stand('standGarden', 'Garden', 16.6, -33.5, -0.15),
    stand('standYard', 'Back yard, middle', -7.8, -27.4),
    stand('standYardLeft', 'Back yard, left', -12, -32, 0.25),
    stand('standYardRight', 'Back yard, right', -3.7, -32, -0.25)
];

// The yard behind the arcade, and the stones round its middle that play when you step on them.
export const YARD = { x0: -13.5, z0: -33.6, x1: -2.2, z1: -21.5 };
export const STONES = Array.from({ length: 8 }, (_, i) => {
    const a = i / 8 * Math.PI * 2 - Math.PI * 0.75;
    return { x: -7.8 + Math.sin(a) * 2.7, z: -27.4 + Math.cos(a) * 2.7, r: 0.55 };
});

// The stall on the square with what you can get for tickets.
export const PRIZE_STALL = { x: 5.8, z: -1.2, r: 1.2 };

// The chair on the porch.
export const CHAIR = { x: -16, z: 16.6 };

// The arcade: a hall you walk into, open to the square. Center, width, depth, wall height.
export const HALL = { x: 0, z: -15, w: 18, d: 12, h: 4.4, wall: 0.3, door: 4.4 };

// The ground you can stand on: overlapping rectangles, minus round things and cabinets.
export const GROUND = [
    { x0: -21, z0: 18.6, x1: -9, z1: 24 },    // porch yard
    { x0: -9.5, z0: 18.6, x1: 2, z1: 22.6 },  // lane
    { x0: -2, z0: 7.5, x1: 2, z1: 22.6 },     // up to the square
    { x0: -9, z0: -8, x1: 9, z1: 8 },         // square
    { x0: -10.4, z0: -2.4, x1: -8.5, z1: 0.4 },// to the Wardrobe's door
    { x0: 8.5, z0: 3.6, x1: 10.4, z1: 6.4 },  // to the Workshop's door
    { x0: -2.2, z0: -9.8, x1: 2.2, z1: -7.5 },// through the arcade's door
    { x0: -8.7, z0: -20.7, x1: 8.7, z1: -9.3 },// the arcade
    { x0: 8.5, z0: -5, x1: 16, z1: -1 },      // out of the square
    { x0: 15.5, z0: -7.4, x1: 16.9, z1: -4.6 },// to the Lab's door
    { x0: 12, z0: -22.5, x1: 16, z1: -1 },    // up to the garden
    { x0: 6, z0: -35, x1: 22, z1: -22 },      // garden
    { x0: -3, z0: -23.3, x1: 6.6, z1: -21.5 },// the lane behind the arcade
    YARD,
    { x0: 9.1, z0: -17.6, x1: 12.5, z1: -7.9 },  // beside the arcade, where the way up to its roof is
    { x0: 8.5, z0: -8.2, x1: 12.5, z1: -4.8 }  // in front of the first step
];

export const FOUNTAIN = { x: -5.2, z: 1, r: 1.8 };
export const POND = { x: 14, z: -29, r: 3 };

// ─── Up high ───────────────────────────────────────────────────────────────

// What you can stand on: round (r) or not (w, d), its top, and where its underside is, if you
// can walk below it. A bouncy one throws you up again. A roof one stands on the arcade's roof.
export const ROOF = HALL.h + 0.3;
const step = (name, x, z, top) => ({ name, step: true, x, z, r: 1, top });
const WALL = HALL.x + HALL.w / 2;
// Each step beside the arcade reaches the wall, or you could fall in behind it and not get out.
const reaches = ({ name, x, z, top }) => ({ name: name + ' to the wall', wall: true, x: (WALL + x) / 2, z, w: x - WALL, d: 2.3, top });
const BESIDE = [step('step 1', 10.6, -9.2, 0.95), step('step 2', 10.6, -11.5, 1.9), step('step 3', 10.6, -13.8, 2.85), step('step 4', 10.6, -16.1, 3.8)];
export const PLATFORMS = [
    ...BESIDE, ...BESIDE.map(reaches),
    step('garden 1', 10.6, -34.15, 0.95), step('garden 2', 12.9, -34.15, 1.9),
    step('porch', -19.6, 21.6, 0.95),
    { name: 'roof', x: HALL.x, z: HALL.z, w: HALL.w + 0.6, d: HALL.d + 0.4, top: ROOF, under: HALL.h },
    ...[-1, 1].map(side => ({ name: side < 0 ? 'left awning' : 'right awning', x: side * 5.8, z: -7.95, w: 4.9, d: 2.3, top: 3.5, under: 3, bouncy: true })),
    { name: 'front', x: HALL.x, z: -9, w: 11.3, d: 0.6, top: HALL.h + 1.8, under: HALL.h },
    { name: 'crate', roof: true, x: -3.7, z: -17.6, w: 1.4, d: 1.4, top: ROOF + 0.95, under: ROOF },
    { name: 'tank', roof: true, x: -6.2, z: -18, r: 1.35, top: ROOF + 1.9, under: ROOF },
    { name: 'skylight', roof: true, x: 3.4, z: -14.6, w: 3.6, d: 2.2, top: ROOF + 0.55, under: ROOF },
    { name: 'chimney', roof: true, x: 6.4, z: -19, w: 1.5, d: 1.5, top: ROOF + 1.8, under: ROOF }
];

// The golden guitar picks: hidden about the town, each a jump or a climb away. y is its middle.
export const PICKS = [
    { id: 'square', x: 3.6, y: 2.5, z: 5 },
    { id: 'steps', x: 10.6, y: 4.1, z: -13.8 },
    { id: 'corner', x: 7.6, y: ROOF + 1, z: -20.5 },
    { id: 'tank', x: -6.2, y: ROOF + 3, z: -18 },
    { id: 'awning', x: -7.2, y: 5.5, z: -8.2 },
    { id: 'garden', x: 12.9, y: 3.2, z: -34.15 },
    { id: 'porch', x: -19.6, y: 3.3, z: 21.6 }
];

export const PLAYER_HEIGHT = 1.6;
const STEP_UP = 0.35;            // you step onto anything this much higher
const OVER_THINGS = 2.4;         // this far up you pass over what stands on the ground

const within = (p, x, z, more = 0) => p.r ? Math.hypot(x - p.x, z - p.z) < p.r + more : Math.abs(x - p.x) < p.w / 2 + more && Math.abs(z - p.z) < p.d / 2 + more;

// What is under your feet when they are this far up: { up, on }, on being the platform, if it
// is one. Null where there is nothing to land on.
export function floorUnder(x, z, up = 0) {
    let best = onGround(x, z) && (up > OVER_THINGS || clearOfThings(x, z)) ? { up: 0, on: null } : null;
    for (const p of PLATFORMS) if (p.top <= up + STEP_UP && (!best || p.top > best.up) && within(p, x, z)) best = { up: p.top, on: p };
    return best;
}

// The street lamps.
export const LAMPS = [[-3.4, 9.2], [3.4, 9.2], [-8.7, -3.6], [8.8, 2.4], [-3.2, 17.5], [-9.2, 17.9], [16.8, -4], [16.8, -12], [11.2, -18], [7, -23], [21, -23], [-20.4, 18], [-13.1, -26.5]].map(([x, z]) => ({ x, z }));

// What does something when you touch it, and is big enough to have a button when you walk up
// to it. Lamps, trees and decorations react too, and have one for a keyboard or a controller,
// which can't tap them: wonders.js.
export const TOUCHABLE = ['fountain', 'pond', 'neighbor'];
export const TABLES = [
    { name: 'left table', x: -5.6, z: -12, r: 1.7 },
    { name: 'right table', x: 5.6, z: -12, r: 1.7 }
];
export const TREES = [
    { x: -8, z: -6.7, r: 0.5 }, { x: 8, z: -6.7, r: 0.5 },
    { x: 8.5, z: -32, r: 0.5 }, { x: 19.5, z: -25, r: 0.5 }, { x: 20, z: -32.5, r: 0.5 }, { x: 8.2, z: -25, r: 0.5 }
];

// The map board, beside where you start. turn: how far it faces round from south.
export const BOARD = { x: 2.7, z: 1.6, r: 0.95, turn: -0.25 };

// The part of the world the map shows. On the map, 0 to 1 runs left to right and top to bottom.
export const MAP = { x0: -24, z0: -44, x1: 31, z1: 33 };
export const onMap = ({ x, z }) => ({ x: (x - MAP.x0) / (MAP.x1 - MAP.x0), y: (z - MAP.z0) / (MAP.z1 - MAP.z0) });
export const fromMap = ({ x, y }) => ({ x: MAP.x0 + x * (MAP.x1 - MAP.x0), z: MAP.z0 + y * (MAP.z1 - MAP.z0) });

// Where picking a point on the map takes you: the named place it is in, or the open ground
// right by it. Null when there is none.
export function landing(p) {
    if (inHall(p.x, p.z)) return { x: HALL.x, z: HALL.z + 3.6 };
    const open = nearestOpen(p);
    return Math.hypot(open.x - p.x, open.z - p.z) <= 4 ? open : null;
}

// The houses you can go into, and what a shop changes: a tab of the Customize panel.
export const SHOPS = [
    { slug: 'wardrobe', name: 'Wardrobe', tab: 'you', verb: 'Change your look', color: '#ff5570', x: -10.5, z: -1, out: 1 },
    { slug: 'workshop', name: 'Workshop', tab: 'town', verb: 'Change the town', color: '#2a9d9a', x: 10.5, z: 5, out: -1 },
    { slug: 'labroom', name: 'Lab', color: '#a88aff', x: 17, z: -6, out: -1 }
];

// Each shop's room is a real place, too far from the town to see: going through the door takes
// you there. North is the wall with the mirror, or with the themes. Center, width and depth.
export const ROOMS = {
    wardrobe: { x: 300, z: 1.45, w: 14, d: 8.1 },
    workshop: { x: 340, z: 1.45, w: 14, d: 8.1 },
    labroom: { x: 380, z: 1.45, w: 14, d: 8.1 }
};
const NORTH = -0.9, SOUTH = 5.45;          // how far you can walk, in every room
const ROOM_GROUND = Object.values(ROOMS).map(r => ({ x0: r.x - 6.8, x1: r.x + 6.8, z0: NORTH, z1: SOUTH }));

// What you can use in the rooms: where it is, the place to stand, and how wide it is.
const inRoom = (room, name, x, z, sx, sz, r = 0, high = 2.35) =>
    ({ name, room, x: ROOMS[room].x + x, z, r, high, stand: { x: ROOMS[room].x + sx, z: sz } });
// The Lab's machines: along the back wall, then down the sides. turn: which way one faces.
export const LAB_SPOTS = [
    ...[-2.6, 2.6, -5.2, 5.2].map(x => ({ x, z: -1.7, turn: 0, stand: [x, -0.3] })),
    ...[1.2, 2.7, 4.2].flatMap(z => [-1, 1].map(side => ({ x: side * 5.8, z, turn: -side * Math.PI / 2, stand: [side * 4.4, z] })))
];
export const STATIONS = [
    inRoom('wardrobe', 'mirror', 0, -2.4, 0, 0, 0, 3.55),
    ...[0.1, 2, 3.9].flatMap((z, i) => [-1, 1].map((side, j) => inRoom('wardrobe', `outfit ${i * 2 + j + 1}`, side * 5.7, z, side * 4.6, z, 0.55))),
    ...[-5.2, -2.6, 0, 2.6, 5.2].map((x, i) => inRoom('workshop', `theme ${i + 1}`, x, -1.5, x, -0.3, 0, 2.1)),
    ...[1.4, 3.6].map((z, i) => inRoom('workshop', `theme ${i + 6}`, -5.7, z, -4.5, z, 0.6, 2.1)),
    ...[1.2, 2.7, 4.2].map((z, i) => inRoom('workshop', `globe ${i + 1}`, 5.7, z, 4.85, z, 0.5, 1.95)),
    inRoom('workshop', 'bench', 0, 1.6, 0, 2.9, 0.85, 2.1),
    ...LAB.slice(0, LAB_SPOTS.length).map((_, i) => inRoom('labroom', `draft ${i + 1}`, LAB_SPOTS[i].x, LAB_SPOTS[i].z, ...LAB_SPOTS[i].stand, 0.62, 2.72)),
    inRoom('labroom', 'cellar', 0, -2, 0, -0.3, 0, 3.2),
    ...Object.keys(ROOMS).map(room => inRoom(room, room + ' out', 0, 5.4, 0, 4.7, 0, 2.2))
];

export const stationOf = name => STATIONS.find(s => s.name === name) || CELLAR_SPOTS.find(s => s.name === name);

// Where you are: in the arcade, in a shop's room, in the cellar, or in the town.
export function areaAt(x, z, up = 0) {
    if (up > 3) return 'town';             // on the arcade's roof
    if (inHall(x, z)) return 'arcade';
    if (inCellar(x)) return 'cellar';
    return Object.keys(ROOMS).find(id => Math.abs(x - ROOMS[id].x) < ROOMS[id].w / 2 + 1) || 'town';
}

// Where you come in, facing the wall you came for, and where you stand once you are out again.
export const insideOf = slug => ({ x: ROOMS[slug].x, z: 3.7, aim: { x: ROOMS[slug].x, z: -5 } });
export function outsideOf(slug) {
    const { stand } = doorOf(slug), shop = SHOPS.find(s => s.slug === slug);
    return { ...stand, aim: { x: stand.x + shop.out * 5, z: stand.z } };
}

// The way you go through a shop's door, as a heading: 0 is north.
export const doorway = ({ slug, into }) => into ? SHOPS.find(s => s.slug === slug).out * Math.PI / 2 : Math.PI;

// The shop whose door you have just walked through, in or out: { slug, into }, or null.
export function throughDoor(x, z) {
    for (const shop of SHOPS) {
        if ((shop.x - x) * shop.out > -0.6 && Math.abs(x - shop.x) < 1.5 && Math.abs(z - shop.z) < 1.2) return { slug: shop.slug, into: true };
        if (Math.abs(x - ROOMS[shop.slug].x) < 1.2 && z > SOUTH - 0.45) return { slug: shop.slug, into: false };
    }
    return null;
}

// The cabinets stand in two rows that face the door, so you see every screen as you come in.
export const CABINET = { w: 1.3, d: 1.1 };
const row = (name, z, xs) => xs.map((x, i) => ({ name: `${name} ${i + 1}`, x, z }));
export const CABINETS = [
    ...row('front', -15.7, [-7.7, -5.3, -2.9, 2.9, 5.3, 7.7]),
    ...row('back', -20, [-7.5, -5, -2.5, 0, 2.5, 5, 7.5])
];

// The stand with your medals, in the middle of the hall. It is low, so you see over it.
export const MEDAL_STAND = { x: 0, z: -15.4, r: 1.25 };

// Center, width (x), depth (z), wall height, roof height, and the side its front is on. Only a
// shop has a door; the others are there to look at.
export const HOUSES = [
    { x: -16, z: 11, w: 10, d: 7, h: 3.2, roof: 2.2, door: 's' },   // behind the porch
    { x: -6, z: 13.5, w: 6, d: 7, h: 3.4, roof: 2, door: 's' },
    { x: -16, z: 28.5, w: 8, d: 6, h: 3, roof: 1.8, door: 'n' },
    { x: -7, z: 27, w: 7, d: 6, h: 3, roof: 2, door: 'n' },
    { x: 0, z: 27.5, w: 5, d: 6, h: 3.6, roof: 1.6, door: 'n' },
    { x: 6.2, z: 23.5, w: 5, d: 6, h: 3, roof: 1.8, door: 'w' },
    { x: 7, z: 14.5, w: 7, d: 7, h: 4.6, roof: 2, door: 'w' },
    { x: -13.5, z: -1, w: 6, d: 8, h: 5, roof: 2.4, door: 'e', shop: 'wardrobe' },
    { x: -14, z: -14, w: 7, d: 9, h: 4.4, roof: 2.2, door: 'e' },
    { x: 13.5, z: 5, w: 6, d: 8, h: 4.6, roof: 2, door: 'w', shop: 'workshop' },
    { x: 20, z: -6, w: 6, d: 8, h: 4.2, roof: 2, door: 'w', shop: 'labroom' },
    { x: 20, z: -16, w: 6, d: 7, h: 4.2, roof: 2, door: 'w' },
    { x: 14, z: -39.5, w: 14, d: 6, h: 4.6, roof: 2.4, door: 's' }, // round the garden
    { x: 1.5, z: -28.5, w: 6, d: 10, h: 3.6, roof: 2, door: 'e' },
    { x: 26.5, z: -28.5, w: 7, d: 10, h: 3.8, roof: 2, door: 'w' }
];

const ROUND_THINGS = [BOARD, FOUNTAIN, POND, MEDAL_STAND, PRIZE_STALL, ...STANDS, ...TABLES, ...TREES, ...STATIONS.filter(s => s.r), ...placesInCellar];
// Each shop's doorstep, then the rooms.
const OPEN_GROUND = [...GROUND, ...SHOPS.map(s => ({ x0: s.x - 0.8, x1: s.x + 0.8, z0: s.z - 0.8, z1: s.z + 0.8 })), ...ROOM_GROUND];

// Whether you can be here with your feet this far up. There is always something below to land on.
export function canStand(x, z, up = 0) {
    return !PLATFORMS.some(p => p.top > up + STEP_UP && (p.under || 0) < up + PLAYER_HEIGHT && within(p, x, z, PLAYER_RADIUS)) && Boolean(floorUnder(x, z, up));
}

function onGround(x, z) {
    const r = PLAYER_RADIUS;
    // Checking the four edges of the body lets rectangles join without a seam.
    const on = (px, pz) => OPEN_GROUND.some(g => px >= g.x0 && px <= g.x1 && pz >= g.z0 && pz <= g.z1) || cellarFloor(px, pz);
    return on(x - r, z) && on(x + r, z) && on(x, z - r) && on(x, z + r);
}

function clearOfThings(x, z) {
    const r = PLAYER_RADIUS;
    return ROUND_THINGS.every(t => Math.hypot(x - t.x, z - t.z) >= t.r + r) &&
        CABINETS.every(c => Math.abs(x - c.x) >= CABINET.w / 2 + r || Math.abs(z - c.z) >= CABINET.d / 2 + r);
}

export function inHall(x, z) {
    return Math.abs(x - HALL.x) < HALL.w / 2 && Math.abs(z - HALL.z) < HALL.d / 2;
}

// One step of walking. Walls and corners are slid along, not stuck to.
// up: how far your feet are above the ground.
export function walk({ x, z, up = 0 }, dx, dz) {
    if (canStand(x + dx, z + dz, up)) return { x: x + dx, z: z + dz };
    if (dx && canStand(x + dx, z, up)) return { x: x + dx, z };
    if (dz && canStand(x, z + dz, up)) return { x, z: z + dz };
    const length = Math.hypot(dx, dz);
    for (const turn of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
        const a = Math.atan2(dz, dx) + turn;
        const step = length * Math.cos(turn);
        const nx = x + Math.cos(a) * step, nz = z + Math.sin(a) * step;
        if (canStand(nx, nz, up)) return { x: nx, z: nz };
    }
    return { x, z };
}

export function placeAt(x, z, up = 0) {
    if (up >= ROOF) return ON_ROOF;
    if (inCellar(x)) return DOWN;
    const shop = SHOPS.find(s => s.slug === areaAt(x, z));
    if (shop) return PLACES.find(p => p.name === shop.name);
    return PLACES.find(p => Math.hypot(x - p.x, z - p.z) <= p.reach) || null;
}

// ─── Finding the way to a tapped spot ──────────────────────────────────────

const CELL = 0.5;

function clear(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.02);
    for (let i = 1; i <= steps; i++) {
        if (!canStand(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps)) return false;
    }
    return true;
}

// The corners to walk through from one spot to another, or null when there is no way.
// It looks on a grid laid from where you are. A narrow place can fall between its lines, so
// then it looks from the other end.
export function findPath(from, to) {
    if (!canStand(to.x, to.z)) return null;
    if (clear(from, to)) return [{ x: to.x, z: to.z }];
    const there = search(from, to);
    if (there) return there;
    const back = search(to, from);
    return back && [...back.slice(0, -1).reverse(), { x: to.x, z: to.z }];
}

function search(from, to) {
    const at = (i, j) => ({ x: from.x + i * CELL, z: from.z + j * CELL });
    const left = (i, j) => Math.hypot(from.x + i * CELL - to.x, from.z + j * CELL - to.z);
    const nodes = new Map([['0,0', { i: 0, j: 0, cost: 0, total: left(0, 0), back: null, done: false }]]);
    const open = [nodes.get('0,0')];
    while (open.length) {
        open.sort((a, b) => b.total - a.total);
        const node = open.pop();
        if (node.done) continue;
        node.done = true;
        if (left(node.i, node.j) < CELL * 1.5 && clear(at(node.i, node.j), to)) {
            const points = [{ x: to.x, z: to.z }];
            for (let n = node; n; n = n.back) points.unshift(at(n.i, n.j));
            return straighten(points);
        }
        for (let di = -1; di <= 1; di++) {
            for (let dj = -1; dj <= 1; dj++) {
                const i = node.i + di, j = node.j + dj, key = i + ',' + j;
                const p = at(i, j);
                if ((!di && !dj) || !canStand(p.x, p.z)) continue;
                if (di && dj && !(canStand(p.x, p.z - dj * CELL) && canStand(p.x - di * CELL, p.z))) continue;
                const cost = node.cost + Math.hypot(di, dj) * CELL;
                const known = nodes.get(key);
                if (known && known.cost <= cost) continue;
                const next = { i, j, cost, total: cost + left(i, j), back: node, done: false };
                nodes.set(key, next);
                open.push(next);
            }
        }
    }
    return null;
}

// Leaves out every corner you can see past.
function straighten(points) {
    const path = [];
    let here = 0;
    while (here < points.length - 1) {
        let next = points.length - 1;
        while (next > here + 1 && !clear(points[here], points[next])) next--;
        path.push(points[next]);
        here = next;
    }
    return path;
}

// ─── Cabinets and card tables ──────────────────────────────────────────────

// The place a game opens from: { x, z, reach, stand, sign }. You play from in front of a
// cabinet, or from round a table; its sign hangs over it.
export function doorOf(at) {
    if (at === 'map') {
        const stand = { x: BOARD.x + Math.sin(BOARD.turn) * 1.7, z: BOARD.z + Math.cos(BOARD.turn) * 1.7 };
        return { ...stand, reach: 1.5, stand, sign: { x: BOARD.x, y: 3.7, z: BOARD.z } };
    }
    if (at === 'medals') {
        const { x, z, r } = MEDAL_STAND, stand = { x, z: z + r + 0.5 };
        return { ...stand, reach: 1.4, stand, sign: { x, y: 2.15, z: z - 0.6 } };
    }
    if (at === 'prizes') {
        const { x, z, r } = PRIZE_STALL, stand = { x, z: z + r + 0.5 };
        return { ...stand, reach: 1.5, stand, sign: { x, y: 3.35, z: z + 0.6 } };
    }
    const round = { fountain: [FOUNTAIN, 1.9], pond: [POND, 0.4] }[at];
    if (round) {
        const [{ x, z, r }, y] = round;
        return { x, z, reach: r + 1.2, stand: { x, z: z + r + 0.5 }, sign: { x, y, z } };
    }
    if (at === 'neighbor') {
        const stand = { x: CHAIR.x, z: 19 };
        return { ...stand, reach: 1.7, stand, sign: { x: CHAIR.x, y: 1.6, z: CHAIR.z } };
    }
    const spot = STANDS.find(s => s.key === at);
    if (spot) {
        const { x, z, r } = spot, stand = { x, z: z + r + 0.6 };
        return { x, z, reach: r + 1.1, stand, sign: { x, y: 1.2, z } };
    }
    const station = stationOf(at);
    if (station) {
        const { stand, x, z, high } = station;
        return { ...stand, reach: 0.95, stand, sign: { x, y: high, z } };
    }
    const shop = SHOPS.find(s => s.slug === at);
    if (shop) {
        const stand = { x: shop.x + shop.out * 1.1, z: shop.z };
        return { ...stand, reach: 1.6, stand, sign: { x: shop.x + shop.out * 0.95, y: 3.15, z: shop.z } };
    }
    const table = TABLES.find(t => t.name === at);
    if (table) {
        return { x: table.x, z: table.z, reach: table.r + 1, stand: { x: table.x, z: table.z + table.r + 0.4 },
            sign: { x: table.x, y: 2.5, z: table.z - 1.7 } };
    }
    const { x, z } = CABINETS.find(c => c.name === at);
    const stand = { x, z: z + 1.4 };
    return { ...stand, reach: 1.5, stand, sign: { x, y: 2.72, z: z + 0.1 } };
}

// Of these doors, the nearest one within reach of here, or null.
export function doorNear(doors, x, z) {
    const away = d => Math.hypot(x - d.x, z - d.z);
    return doors.filter(d => away(d) <= d.reach).sort((a, b) => away(a) - away(b))[0] || null;
}

// The open ground nearest to a point, or the nearest free place this far up. Never through
// the arcade's wall.
export function nearestOpen(p, up = 0) {
    for (let r = 0; r < 8; r += 0.25) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            // South first, where the browser's camera is.
            const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
            if (canStand(x, z, up) && inHall(x, z) === inHall(p.x, p.z)) return { x, z };
        }
    }
    return { ...START };
}

// ─── Pointing and hopping in VR ─────────────────────────────────────────────────────────

const POINT_REACH = 14;

// Whether no house and no wall of the arcade is between two places. You see through its door.
// high: from the roof, or to it, its walls are not in the way.
function inSight(a, b, high = false) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25) || 1;
    let was = a;
    for (let i = 1; i <= steps; i++) {
        const p = { x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps };
        if (inCellar(p.x) && !cellarFloor(p.x, p.z)) return false;
        if (HOUSES.some(h => Math.abs(p.x - h.x) < h.w / 2 && Math.abs(p.z - h.z) < h.d / 2)) return false;
        if (!high && inHall(p.x, p.z) !== inHall(was.x, was.z) && (Math.abs(p.x - HALL.x) > HALL.door / 2 || p.z < HALL.z)) return false;
        was = p;
    }
    return true;
}

// The platform a line through these two points comes down on, and where, or null.
function comesDownOn(a, b) {
    let first = null;
    for (const on of PLATFORMS) {
        if (a.y <= on.top || b.y > on.top) continue;
        const t = (a.y - on.top) / (a.y - b.y), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        if ((!first || t < first.t) && within(on, x, z) && canStand(x, z, on.top)) first = { t, x, z, up: on.top };
    }
    return first;
}

// The ground a straight line from a pointing hand meets, or the open ground right by it. up:
// how high that is, on a platform.
export function groundAt(origin, direction) {
    const none = { ok: false, x: 0, z: 0 };
    if (direction.y > -0.02) return none;
    const high = origin.y > ROOF;
    const top = comesDownOn(origin, { x: origin.x + direction.x * 30, y: origin.y + direction.y * 30, z: origin.z + direction.z * 30 });
    if (top && Math.hypot(top.x - origin.x, top.z - origin.z) < POINT_REACH && inSight(origin, top, true)) return { ok: true, x: top.x, z: top.z, up: top.up };
    const far = origin.y / -direction.y;
    const p = { x: origin.x + direction.x * far, z: origin.z + direction.z * far };
    if (Math.hypot(p.x - origin.x, p.z - origin.z) > POINT_REACH || !inSight(origin, p, high)) return none;
    if (canStand(p.x, p.z)) return { ok: true, ...p };
    const open = nearestOpen(p);
    return Math.hypot(open.x - p.x, open.z - p.z) < 0.8 ? { ok: true, ...open } : none;
}

// The same for a bare hand, which always finds somewhere: pointing at a wall or the horizon
// goes as far that way as there is open ground in sight.
export function groundToward(origin, direction, up = 0) {
    const there = groundAt(origin, direction);
    if (there.ok || direction.y > 0.5) return there;
    const flat = Math.hypot(direction.x, direction.z) || 1;
    const meets = direction.y < -0.02 ? (origin.y - up) / -direction.y * flat : Infinity;
    for (let far = Math.min(9, meets); far >= 1.5; far -= 0.5) {
        const p = { x: origin.x + direction.x / flat * far, z: origin.z + direction.z / flat * far };
        const floor = canStand(p.x, p.z, up) && floorUnder(p.x, p.z, up);
        if (floor && Math.abs(floor.up - up) <= STEP_UP && inSight(origin, p, up > 0)) return { ok: true, ...p, up: floor.up };
    }
    return { ok: false, x: 0, z: 0 };
}

const THROW_SPEED = 7.5;
const GRAVITY = 9.8;

// The arc from a pointing hand to the ground: its points, and whether you may land there.
export function hopArc(origin, direction, steps = 24) {
    const vy = direction.y * THROW_SPEED;
    const flight = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, origin.y))) / GRAVITY;
    const points = [];
    for (let i = 0; i < steps; i++) {
        const t = flight * i / (steps - 1);
        const p = {
            x: origin.x + direction.x * THROW_SPEED * t,
            y: origin.y + vy * t - GRAVITY * t * t / 2,
            z: origin.z + direction.z * THROW_SPEED * t
        };
        const on = i && comesDownOn(points[i - 1], p);
        if (on) {
            // The rest of the line waits where it lands.
            while (points.length < steps) points.push({ x: on.x, y: on.up, z: on.z });
            return { points, x: on.x, z: on.z, up: on.up, ok: true };
        }
        points.push(p);
    }
    const end = points[steps - 1];
    return { points, x: end.x, z: end.z, ok: canStand(end.x, end.z) && (!inCellar(end.x) || inSight(origin, end)) };
}
