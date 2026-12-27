// The town's plan and its rules, with no drawing, so tests can check them.
// Units are meters at life size. North is -z, which is up the screen.

export const PLAYER_RADIUS = 0.3;

export const START = { x: -16, z: 21.6 };

export const PLACES = [
    { name: 'The porch', x: -16, z: 20, reach: 6, sign: { x: -11.2, z: 18.2 } },
    { name: 'The square', x: 0, z: 0, reach: 9, sign: { x: 3, z: 8.4 } },
    { name: 'The courtyard', x: 14, z: -28.5, reach: 8, sign: { x: 11.4, z: -21.6 } }
];

// Where the music comes from: the chair on the porch.
export const SONG = { title: 'Lava Music', file: 'shared/music/lava-music.mp3', x: -16, y: 1.2, z: 16.6 };

// The ground you can stand on: overlapping rectangles, minus round things.
export const GROUND = [
    { x0: -21, z0: 18.6, x1: -9, z1: 24 },    // porch yard
    { x0: -9.5, z0: 18.6, x1: 2, z1: 22.6 },  // lane
    { x0: -2, z0: 7.5, x1: 2, z1: 22.6 },     // up to the square
    { x0: -9, z0: -8, x1: 9, z1: 8 },         // square
    { x0: 8.5, z0: -5, x1: 16, z1: -1 },      // out of the square
    { x0: 12, z0: -22.5, x1: 16, z1: -1 },    // up to the courtyard
    { x0: 6, z0: -35, x1: 22, z1: -22 }       // courtyard
];

export const FOUNTAIN = { x: 0, z: 0, r: 2 };
export const TABLES = [
    { name: 'left table', x: 10.8, z: -29, r: 1.7 },
    { name: 'right table', x: 17.2, z: -29, r: 1.7 }
];
export const TREES = [
    { x: -6, z: 5, r: 0.5 }, { x: 6, z: -5.5, r: 0.5 }, { x: -2.3, z: -6.6, r: 0.5 },
    { x: 8.5, z: -32, r: 0.5 }, { x: 19.5, z: -25, r: 0.5 }
];
const ROUND_THINGS = [FOUNTAIN, ...TABLES, ...TREES];

// Center, width (x), depth (z), wall height, roof height, and the side its door is on.
// A game opens from the houses that have a name: see games.js.
export const HOUSES = [
    { x: -16, z: 11, w: 10, d: 7, h: 3.2, roof: 2.2, door: 's' },   // behind the porch
    { name: 'porch neighbor', x: -6, z: 13.5, w: 6, d: 7, h: 3.4, roof: 2, door: 's' },
    { x: -16, z: 28.5, w: 8, d: 6, h: 3, roof: 1.8, door: 'n' },
    { x: -7, z: 27, w: 7, d: 6, h: 3, roof: 2, door: 'n' },
    { x: 0, z: 27.5, w: 5, d: 6, h: 3.6, roof: 1.6, door: 'n' },
    { name: 'lane house', x: 6.2, z: 23.5, w: 5, d: 6, h: 3, roof: 1.8, door: 'w' },
    { name: 'corner house', x: 7, z: 14.5, w: 7, d: 7, h: 4.6, roof: 2, door: 'w' },
    { name: 'square west', x: -13.5, z: -1, w: 6, d: 8, h: 5, roof: 2.4, door: 'e' },
    { name: 'square north west', x: -6, z: -12.5, w: 7, d: 6, h: 5, roof: 2.2, door: 's' },
    { name: 'square north', x: 1.5, z: -12.5, w: 6, d: 6, h: 3.8, roof: 2, door: 's' },
    { name: 'hill west', x: 8, z: -14, w: 6, d: 8, h: 3.4, roof: 2, door: 'e' },
    { name: 'square east', x: 13.5, z: 5, w: 6, d: 8, h: 4, roof: 2, door: 'w' },
    { x: 20, z: -6, w: 6, d: 8, h: 3.4, roof: 2, door: 'w' },
    { name: 'hill east', x: 20, z: -16, w: 6, d: 7, h: 4.2, roof: 2, door: 'w' },
    { x: 14, z: -39.5, w: 14, d: 6, h: 4.6, roof: 2.4, door: 's' }, // round the courtyard
    { x: 2, z: -28.5, w: 6, d: 10, h: 3.6, roof: 2, door: 'e' },
    { x: 26.5, z: -28.5, w: 7, d: 10, h: 3.8, roof: 2, door: 'w' }
];

export function canStand(x, z) {
    const r = PLAYER_RADIUS;
    // Checking the four edges of the body lets rectangles join without a seam.
    const onGround = (px, pz) => GROUND.some(g => px >= g.x0 && px <= g.x1 && pz >= g.z0 && pz <= g.z1);
    return onGround(x - r, z) && onGround(x + r, z) && onGround(x, z - r) && onGround(x, z + r) &&
        ROUND_THINGS.every(t => Math.hypot(x - t.x, z - t.z) >= t.r + r);
}

// One step of walking. Walls and corners are slid along, not stuck to.
export function walk(from, dx, dz) {
    const { x, z } = from;
    if (canStand(x + dx, z + dz)) return { x: x + dx, z: z + dz };
    if (dx && canStand(x + dx, z)) return { x: x + dx, z };
    if (dz && canStand(x, z + dz)) return { x, z: z + dz };
    const length = Math.hypot(dx, dz);
    for (const turn of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
        const a = Math.atan2(dz, dx) + turn;
        const step = length * Math.cos(turn);
        const nx = x + Math.cos(a) * step, nz = z + Math.sin(a) * step;
        if (canStand(nx, nz)) return { x: nx, z: nz };
    }
    return { x, z };
}

export function placeAt(x, z) {
    return PLACES.find(p => Math.hypot(x - p.x, z - p.z) <= p.reach) || null;
}

// ─── Doors ─────────────────────────────────────────────────────────────────

const DOOR_REACH = 3.2;
const OUT = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// The place a game opens from: { x, z, reach, sign }. The sign hangs over it.
export function doorOf(at) {
    const table = TABLES.find(t => t.name === at);
    if (table) return { x: table.x, z: table.z, reach: table.r + 1.4, sign: { x: table.x, y: 2.5, z: table.z - 1.7 } };
    const house = HOUSES.find(h => h.name === at);
    const [ox, oz] = OUT[house.door];
    const x = house.x + ox * house.w / 2, z = house.z + oz * house.d / 2;
    return { x, z, reach: DOOR_REACH, sign: { x: x + ox * 1.55, y: 2.9, z: z + oz * 0.8 } };
}

// Of these doors, the nearest one within reach of here, or null.
export function doorNear(doors, x, z) {
    const away = d => Math.hypot(x - d.x, z - d.z);
    return doors.filter(d => away(d) <= d.reach).sort((a, b) => away(a) - away(b))[0] || null;
}

// The open ground nearest to a point.
export function nearestOpen(p) {
    for (let r = 0; r < 8; r += 0.25) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            // South first, where the browser's camera is.
            const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
            if (canStand(x, z)) return { x, z };
        }
    }
    return { ...START };
}

// ─── Hearing ───────────────────────────────────────────────────────────────

const FULL_WITHIN = 4;
const SILENT_BEYOND = 26;
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.min(1, Math.max(0, t));

// How loud a song is from this far away, 0 to 1.
export function loudness(distance) {
    return Math.pow(1 - clamp01((distance - FULL_WITHIN) / (SILENT_BEYOND - FULL_WITHIN)), 2);
}

// Up close a song opens out into its stereo mix; from afar it is one spot of sound.
export function stereoShare(distance) {
    return 1 - smooth(clamp01((distance - 3) / 6));
}

// Songs that start or stop dead get a short fade at each end.
export function edgeFade(time, duration) {
    if (!(duration > 0)) return 1;
    return clamp01(Math.min(time / 1, (duration - time) / 2.5));
}

// ─── Hopping in VR ─────────────────────────────────────────────────────────

const THROW_SPEED = 7.5;
const GRAVITY = 9.8;

// The arc from a pointing hand to the ground: its points, and whether you may land there.
export function hopArc(origin, direction, steps = 24) {
    const vy = direction.y * THROW_SPEED;
    const flight = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, origin.y))) / GRAVITY;
    const points = [];
    for (let i = 0; i < steps; i++) {
        const t = flight * i / (steps - 1);
        points.push({
            x: origin.x + direction.x * THROW_SPEED * t,
            y: origin.y + vy * t - GRAVITY * t * t / 2,
            z: origin.z + direction.z * THROW_SPEED * t
        });
    }
    const end = points[steps - 1];
    return { points, x: end.x, z: end.z, ok: canStand(end.x, end.z) };
}
