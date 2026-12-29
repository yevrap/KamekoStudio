// Flying with the wings: rules only, no drawing. You go over everything and into nothing, and
// always come down where you can stand.
import { HOUSES, TREES, FOUNTAIN, POND, BOARD, PRIZE_STALL, PLATFORMS, HALL, ROOF, canStand, floorUnder, inHall, START } from './town.js';

// A jump, on a screen and in VR.
export const GRAVITY = 18;                // softer than on Earth
export const JUMP = 7;                    // meters a second: up 1.35, enough for one step of the climb
export const BOUNCE = 9.6;                // off an awning, back up to the roof

export const WINGS = 'skywings';          // on your back, in look.js
export const CEILING = 13;                // meters up
export const RISE = 4.5, SINK = 2, DRIFT = 3.5;     // meters a second: up, gliding down, and off to where you can land
const EDGE = { x0: -24, z0: -44, x1: 31, z1: 33 };  // flying stays over the town
const BODY = 0.3;
const OVER_GRASS = 0.9;                   // where there is no landing you hang this high
const TALL = [...TREES.map(t => ({ ...t, r: t.r + 0.9, top: 3.4 })), { ...FOUNTAIN, top: 2.6 }, { ...POND, top: 0.9 }, { ...BOARD, top: 2.9 }, { ...PRIZE_STALL, top: 2.9 }];

const near = (p, x, z) => p.r ? Math.hypot(x - p.x, z - p.z) < p.r + BODY : Math.abs(x - p.x) < p.w / 2 + BODY && Math.abs(z - p.z) < p.d / 2 + BODY;

// How high you have to be here: over roofs, trees and platforms, or on the ground.
export function lowest(x, z) {
    let low = canStand(x, z) && !inHall(x, z) ? 0 : OVER_GRASS;
    for (const h of HOUSES) if (near(h, x, z)) low = Math.max(low, h.h + h.roof + 0.1);
    for (const p of PLATFORMS) if (near(p, x, z)) low = Math.max(low, p.top);
    for (const t of TALL) if (near(t, x, z)) low = Math.max(low, t.top);
    return Math.abs(x - HALL.x) < HALL.w / 2 + BODY && Math.abs(z - HALL.z) < HALL.d / 2 + BODY ? Math.max(low, ROOF) : low;
}

// Where you could stand here, coming down from this height: how high that is, or null.
export function landingAt(x, z, up) {
    const under = floorUnder(x, z, up);
    return under && !(inHall(x, z) && under.up < ROOF) && canStand(x, z, under.up) && under.up >= lowest(x, z) - 0.01 ? under.up : null;
}

export function nearestLanding(x, z) {
    for (let r = 0; r < 40; r += 0.4) {
        for (let n = Math.max(1, Math.ceil(r * 6)), i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
            if (landingAt(px, pz, CEILING) !== null) return { x: px, z: pz };
        }
    }
    return { ...START };
}

// One moment of flying. { x, z, up } is where you are, dx and dz how far you want to go, and
// rises whether you go up. Returns where you are then, and landed once your feet are down.
// to is where you are gliding to by yourself; hand it back the next time.
export function fly({ x, z, up, to = null }, dx, dz, dt, { rises = false, sinks = true } = {}) {
    const steered = Boolean(dx || dz);
    // Over a place you can't land on, coming down takes you to the nearest one you can.
    if (rises || steered || !sinks || landingAt(x, z, up) !== null) to = null;
    else {
        to = to || nearestLanding(x, z);
        const far = Math.hypot(to.x - x, to.z - z) || 1, go = Math.min(1, DRIFT * dt / far);
        dx = (to.x - x) * go;
        dz = (to.z - z) * go;
    }
    const nx = Math.min(EDGE.x1, Math.max(EDGE.x0, x + dx)), nz = Math.min(EDGE.z1, Math.max(EDGE.z0, z + dz));
    // Something in the way lifts you over it.
    if (lowest(nx, nz) > up + 0.05) return { x, z, up: Math.min(lowest(nx, nz), up + RISE * dt), to, landed: false };
    const low = lowest(nx, nz), height = rises ? Math.min(CEILING, up + RISE * dt) : sinks ? up - SINK * dt : up;
    const land = rises ? null : landingAt(nx, nz, up);
    if (land !== null && height <= land + 0.01) return { x: nx, z: nz, up: land, landed: true };
    return { x: nx, z: nz, up: Math.max(low, height), to, landed: false };
}
