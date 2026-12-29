// What happens in the cellar: two kinds of creatures, your weapon, your hearts and the doors.
// No drawing, so tests can play it. cellar.js shows what this says.
//
// Goo squashes down before it hops at you: that is when to step aside or hit it. A big one falls
// apart into small ones. Fizz keeps its distance, lights up and blows a bubble; hit the bubble
// and it flies back.
import { CELLAR_ROOMS, CELLAR_DOORS, open, fits, roomAt } from './cellar-plan.js';

export const HEARTS = 5;
export const REACH = 1.45;                  // meters from you to the edge of what you hit
const WIDE = 1.3;                           // radians to either side of where you face
const SAFE = 1.4;                           // seconds nothing can hurt you again
const BODY = 0.28;
const SWING_EVERY = 0.34;
export const SQUASH = 0.45;                 // seconds of warning before a hop
export const GLOW = 0.8;                    // and before a bubble
const KINDS = {
    goo: { life: 2, r: 0.42, y: 0.35, hopFar: 1.7, air: 0.5, rest: [0.7, 1.3] },
    big: { life: 8, r: 0.95, y: 0.8, hopFar: 2.6, air: 0.7, rest: [0.8, 1.1] },
    fizz: { life: 1, r: 0.36, y: 1.15 }
};
const BUBBLE = { r: 0.17, y: 1.1, speed: 3.1, back: 8, life: 4 };

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function createRun(roll = Math.random) {
    const between = ([a, b]) => a + (b - a) * roll();
    const make = (kind, room, x, z) => ({ kind, ...KINDS[kind], room, x, z, up: 0, wait: 0.6 + roll() * 0.8, hop: null, way: 0, side: roll() < 0.5 ? 1 : -1, struck: 0, push: { x: 0, z: 0 } });
    const run = {
        hearts: HEARTS, armed: false, time: 0, here: 0, fighting: false, over: false, opened: false,
        foes: CELLAR_ROOMS.flatMap((r, i) => r.foes.map(([kind, x, z]) => make(kind, i, r.x + x, r.z + z))),
        bubbles: [],
        jars: CELLAR_ROOMS.flatMap((r, i) => r.jars.map(([x, z]) => ({ room: i, x: r.x + x, z: r.z + z })))
    };
    let safe = 0, swung = 0;
    const quiet = i => !run.foes.some(f => f.room === i);
    const reached = new Set([0]);
    run.isQuiet = quiet;
    run.last = CELLAR_ROOMS.length - 1;

    // Shut while something is after you, and until you hold the weapon. Otherwise every door of
    // a room that you have been in and that is quiet.
    function setDoors() {
        CELLAR_DOORS.forEach(({ a, b }, i) => { open[i] = run.armed && !run.fighting && [a, b].some(r => reached.has(r) && quiet(r)); });
    }
    setDoors();

    function move(f, dx, dz) {
        const room = CELLAR_ROOMS[f.room];
        if (fits(room, f.x + dx, f.z + dz, f.r)) { f.x += dx; f.z += dz; }
        else if (fits(room, f.x + dx, f.z, f.r)) f.x += dx;
        else if (fits(room, f.x, f.z + dz, f.r)) f.z += dz;
        else return false;
        return true;
    }

    function strike(f, dx, dz, power, events) {
        const long = Math.hypot(dx, dz) || 1, shove = f.kind === 'big' ? 1.6 : 5;
        f.life -= power;
        f.struck = 0.3;
        f.push = { x: dx / long * shove, z: dz / long * shove };
        // Nothing stops the big one; a small one needs a moment.
        if (f.kind !== 'big') Object.assign(f, { hop: null, up: 0, wait: Math.max(f.wait, 0.75) });
        if (f.life > 0) return void events.push({ type: 'hit', kind: f.kind, x: f.x, y: f.y, z: f.z });
        run.foes.splice(run.foes.indexOf(f), 1);
        events.push({ type: 'gone', kind: f.kind, x: f.x, y: f.y, z: f.z });
        if (f.kind !== 'big') return;
        for (let i = 0; i < 3; i++) {
            const a = i / 3 * Math.PI * 2 + 0.5, room = CELLAR_ROOMS[f.room];
            const x = f.x + Math.sin(a) * 0.9, z = f.z + Math.cos(a) * 0.9, ok = fits(room, x, z, KINDS.goo.r);
            const small = make('goo', f.room, ok ? x : f.x, ok ? z : f.z);
            small.push = { x: Math.sin(a) * 3, z: Math.cos(a) * 3 };
            small.wait += 0.5;
            run.foes.push(small);
        }
    }

    // Back to the nearest fizz, or straight on where there is none.
    function sendBack(b, facing, events) {
        const goal = run.foes.filter(f => f.kind === 'fizz' && f.room === run.here).sort((p, q) => far(p, b) - far(q, b))[0];
        const a = goal ? Math.atan2(goal.x - b.x, goal.z - b.z) : facing;
        Object.assign(b, { yours: true, left: BUBBLE.life, vx: Math.sin(a) * BUBBLE.back, vz: Math.cos(a) * BUBBLE.back });
        events.push({ type: 'back', x: b.x, y: b.y, z: b.z });
    }

    function hurt(you, from, events) {
        if (safe > 0 || run.over) return;
        safe = SAFE;
        run.hearts--;
        events.push({ type: 'hurt', dx: you.x - from.x, dz: you.z - from.z });
        if (run.hearts > 0) return;
        run.over = true;
        events.push({ type: 'out' });
    }

    // You went up by yourself: what is quiet stays quiet, and you come back rested.
    run.leave = () => {
        run.fighting = false;
        run.here = 0;
        run.hearts = HEARTS;
        run.bubbles.length = 0;
        setDoors();
    };
    run.isSafe = () => safe > 0;
    run.arm = () => {
        run.armed = true;
        setDoors();
    };
    // The chest at the end, once the last room is quiet. Gives the seconds it took.
    run.canOpen = () => run.armed && quiet(run.last) && !run.opened;
    run.openChest = () => {
        if (!run.canOpen()) return null;
        run.opened = true;
        return run.time;
    };
    // The nearest creature or bubble to turn to when you swing, or null.
    run.nearest = (you, within) => [...run.foes.filter(f => f.room === run.here), ...run.bubbles.filter(b => !b.yours)]
        .map(f => ({ f, d: far(f, you) - f.r })).filter(o => o.d < within).sort((a, b) => a.d - b.d).map(o => o.f)[0] || null;

    // One swing on a screen. facing: the direction from you, as atan2(x, z). Null when it is too soon.
    run.swing = (you, facing) => {
        if (!run.armed || run.over || swung > 0) return null;
        swung = SWING_EVERY;
        const events = [];
        const inReach = o => far(o, you) - o.r < REACH && (far(o, you) < 0.6 + o.r || turn(Math.atan2(o.x - you.x, o.z - you.z), facing) < WIDE);
        for (const b of run.bubbles.filter(b => !b.yours && inReach(b))) sendBack(b, facing, events);
        for (const f of run.foes.filter(f => f.room === run.here && inReach(f))) strike(f, f.x - you.x, f.z - you.z, 1, events);
        return events;
    };
    // In VR: the head of the weapon is here, r wide, and moves fast enough to hurt.
    run.strikeAt = (p, r, you) => {
        const events = [];
        if (!run.armed || run.over) return events;
        const near = (o, y) => Math.hypot(o.x - p.x, y - p.y, o.z - p.z) < o.r + r;
        for (const b of run.bubbles.filter(b => !b.yours && near(b, b.y))) sendBack(b, Math.atan2(p.x - you.x, p.z - you.z), events);
        for (const f of run.foes.filter(f => f.room === run.here && f.struck <= 0 && near(f, f.y + f.up))) strike(f, f.x - you.x, f.z - you.z, 1, events);
        return events;
    };

    function hopAbout(f, you, dt) {
        if (f.hop) {
            f.hop.time += dt;
            const share = Math.min(1, f.hop.time / f.air);
            f.up = Math.sin(share * Math.PI) * (f.kind === 'big' ? 0.7 : 0.55);
            move(f, Math.sin(f.way) * f.hop.speed * dt, Math.cos(f.way) * f.hop.speed * dt);
            if (share < 1) return false;
            Object.assign(f, { hop: null, up: 0, wait: SQUASH + between(f.rest) });
            return true;
        }
        const before = f.wait;
        f.wait -= dt;
        // It picks its way when it squashes, so stepping aside then works.
        if (before > SQUASH && f.wait <= SQUASH || f.wait > SQUASH) f.way = Math.atan2(you.x - f.x, you.z - f.z);
        if (f.wait <= 0) f.hop = { time: 0, speed: Math.min(f.hopFar, far(f, you) + 0.3) / f.air };
        return false;
    }

    function keepAway(f, you, dt, events) {
        const d = far(f, you), a = Math.atan2(you.x - f.x, you.z - f.z), ready = f.wait < GLOW;
        f.way = a;
        if (!ready) {
            const goes = d < 2.8 ? a + Math.PI : d > 4.6 ? a : a + f.side * Math.PI / 2, pace = (d < 2.8 ? 1.7 : 1.1) * dt;
            if (!move(f, Math.sin(goes) * pace, Math.cos(goes) * pace)) f.side = -f.side;
        }
        f.wait -= dt;
        if (f.wait > 0) return;
        f.wait = 2.6 + roll() * 0.9;
        run.bubbles.push({ x: f.x + Math.sin(a) * 0.4, y: BUBBLE.y, z: f.z + Math.cos(a) * 0.4, r: BUBBLE.r, vx: Math.sin(a) * BUBBLE.speed, vz: Math.cos(a) * BUBBLE.speed, left: BUBBLE.life, yours: false });
        events.push({ type: 'blow', x: f.x, y: f.y, z: f.z });
    }

    // you: { x, z }. Returns what happened: [{ type, … }].
    run.update = (dt, you) => {
        const events = [];
        if (run.over) return events;
        safe = Math.max(0, safe - dt);
        swung = Math.max(0, swung - dt);
        if (run.armed && !run.opened) run.time += dt;

        // A room begins once you are well inside, so no door shuts on you.
        const now = roomAt(you.x, you.z, 0.7);
        if (now >= 0 && now !== run.here) {
            run.here = now;
            reached.add(now);
        }
        if (now === run.here && run.armed && !run.fighting && !quiet(now)) {
            run.fighting = true;
            run.bubbles.length = 0;
            events.push({ type: 'shut', room: now });
        }
        if (run.fighting) {
            const mine = run.foes.filter(f => f.room === run.here);
            for (const f of mine) {
                f.struck = Math.max(0, f.struck - dt);
                if (f.push.x || f.push.z) {
                    move(f, f.push.x * dt, f.push.z * dt);
                    const slow = Math.exp(-dt * 7);
                    f.push = Math.hypot(f.push.x, f.push.z) < 0.2 ? { x: 0, z: 0 } : { x: f.push.x * slow, z: f.push.z * slow };
                }
                if (f.kind === 'fizz') keepAway(f, you, dt, events);
                else if (hopAbout(f, you, dt)) events.push({ type: 'land', kind: f.kind, x: f.x, z: f.z });
                if (!f.struck && far(f, you) < f.r + BODY && (you.up || 0) < 1) {
                    hurt(you, f, events);
                    // It bounces off you.
                    const a = Math.atan2(f.x - you.x, f.z - you.z);
                    f.push = { x: Math.sin(a) * 4, z: Math.cos(a) * 4 };
                }
            }
            // Not on top of each other.
            for (const f of mine) for (const g of mine) {
                const d = far(f, g), least = (f.r + g.r) * 0.9;
                if (f === g || d >= least) continue;
                const a = d ? Math.atan2(f.x - g.x, f.z - g.z) : roll() * 6;
                move(f, Math.sin(a) * (least - d) / 2, Math.cos(a) * (least - d) / 2);
            }
        }
        for (const b of [...run.bubbles]) {
            b.x += b.vx * dt;
            b.z += b.vz * dt;
            b.left -= dt;
            const hit = b.yours && run.foes.find(f => f.room === run.here && far(f, b) < f.r + b.r + 0.1);
            if (hit) strike(hit, b.vx, b.vz, 2, events);
            const onYou = !b.yours && far(b, you) < BODY + b.r;
            if (onYou) hurt(you, { x: b.x - b.vx, z: b.z - b.vz }, events);
            if (hit || onYou || b.left <= 0 || !fits(CELLAR_ROOMS[run.here], b.x, b.z, b.r)) {
                run.bubbles.splice(run.bubbles.indexOf(b), 1);
                events.push({ type: 'burst', x: b.x, y: b.y, z: b.z });
            }
        }
        for (const jar of [...run.jars]) if (run.hearts < HEARTS && !run.over && far(jar, you) < 0.7) {
            run.jars.splice(run.jars.indexOf(jar), 1);
            run.hearts = Math.min(HEARTS, run.hearts + 2);
            events.push({ type: 'heal', x: jar.x, z: jar.z });
        }
        if (run.fighting && quiet(run.here)) {
            run.fighting = false;
            run.bubbles.length = 0;
            events.push({ type: 'quiet', room: run.here });
        }
        setDoors();
        return events;
    };
    return run;
}

// ─── What you keep ─────────────────────────────────────────────────────────

export const CELLAR_KEY = 'arcadeTown_cellar';     // { won: when you first did it, best: seconds }
export function cellarSave(storage = localStorage) {
    try {
        const { won, best } = JSON.parse(storage.getItem(CELLAR_KEY)) || {};
        return won > 0 && best > 0 ? { won, best } : null;
    } catch {
        return null;
    }
}
// True when it was the first time, or the fastest.
export function keepRun(seconds, storage = localStorage, now = Date.now()) {
    const had = cellarSave(storage), best = Math.max(1, Math.round(seconds));
    try { storage.setItem(CELLAR_KEY, JSON.stringify({ won: had ? had.won : now, best: had ? Math.min(had.best, best) : best })); } catch { /* full or blocked */ }
    return { first: !had, fastest: Boolean(had) && best < had.best };
}
export function clock(seconds) {
    const all = Math.round(seconds);
    return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
}
