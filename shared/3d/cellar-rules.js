// What happens in the cellar: two kinds of creatures, your weapon, your hearts and the doors.
// No drawing, so tests can play it. cellar.js shows what this says.
//
// Goo squashes down before it hops at you: that is when to step aside or hit it. A big one falls
// apart into small ones. Fizz keeps its distance, lights up and blows a bubble; hit the bubble
// and it flies back.
import { CELLAR_ROOMS, CELLAR_DOORS, open, fits, roomAt } from './cellar-plan.js';

export const HEARTS = 5;
export const REACH = 1.7;                   // meters from you to the edge of what the joystick hits
const WIDE = 1.3;                           // radians to either side of where you face
const SAFE = 1.4;                           // seconds nothing can hurt you again
const BODY = 0.28;
export const SQUASH = 0.45;                 // seconds of warning before a hop
export const GLOW = 0.8;                    // and before a bubble
// What you can take along: one thing for your hand and one for your side, no more. Each is another
// way to play, none is simply better. The joystick is free; prizes.js has what the others cost
// (BOOSTS), for one run each. These are for your hand:
//   power: life a hit takes. every: seconds between hits. far: how near a creature has to be for
//   a swing to turn to it. shove: how hard it pushes. head: how wide its end is, for VR.
export const KITS = {
    joystick: { power: 1, every: 0.34, far: 2.1, shove: 5, head: 0.26 },
    // Everything round you at once, and hard. But it comes down late, and then it has to come up again.
    hammer: { power: 3, every: 0.85, far: 2.3, shove: 10, head: 0.34, late: 0.22, round: 1.95 },
    // From across the room, but only the first thing in its way, and it doesn't stop what is near you.
    yoyo: { power: 1, every: 0.32, far: 3.7, shove: 1.5, head: 0.2, out: 3.6, speed: 9 }
};
// And for your side. friend: a goo that fights beside you, and that they go after too; it lives on
// two of your hearts. jar: every few hits a bubble of your own flies off, but red jars help less.
export const SIDES = { friend: { hearts: HEARTS - 2, heal: 2 }, jar: { hearts: HEARTS, heal: 1 } };
const BUBBLE_EVERY = 3;                     // hits
const FRIEND = { r: 0.32, hopFar: 2.1, air: 0.42, rest: 0.4 };
const KINDS = {
    goo: { life: 2, r: 0.42, y: 0.35, hopFar: 1.7, air: 0.5, rest: [0.7, 1.3] },
    big: { life: 8, r: 0.95, y: 0.8, hopFar: 2.6, air: 0.7, rest: [0.8, 1.1] },
    fizz: { life: 1, r: 0.36, y: 1.15 }
};
const OWN = 5.01;                           // how hard a bubble of yours pushes
const BUBBLE = { r: 0.17, y: 1.1, speed: 3.1, back: 8, life: 4 };

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function createRun(roll = Math.random) {
    const between = ([a, b]) => a + (b - a) * roll();
    const make = (kind, room, x, z) => ({ kind, ...KINDS[kind], room, x, z, up: 0, wait: 0.6 + roll() * 0.8, hop: null, way: 0, side: roll() < 0.5 ? 1 : -1, struck: 0, push: { x: 0, z: 0 } });
    const run = {
        hearts: HEARTS, armed: false, kit: 'joystick', side: null, most: HEARTS, begun: false, yo: null, friend: null, time: 0, here: 0, fighting: false, over: false, opened: false,
        foes: CELLAR_ROOMS.flatMap((r, i) => r.foes.map(([kind, x, z]) => make(kind, i, r.x + x, r.z + z))),
        bubbles: [],
        jars: CELLAR_ROOMS.flatMap((r, i) => r.jars.map(([x, z]) => ({ room: i, x: r.x + x, z: r.z + z })))
    };
    let safe = 0, swung = 0, coming = 0, hits = 0;       // coming: seconds until the hammer lands
    const kit = () => KITS[run.kit];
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

    function strike(f, dx, dz, power, events, hard = kit().shove) {
        const long = Math.hypot(dx, dz) || 1, shove = f.kind === 'big' ? hard * 0.32 : hard;
        f.life -= power;
        if (run.side === 'jar' && hard !== OWN && ++hits % BUBBLE_EVERY === 0) blowOwn(f, events);
        f.struck = 0.3;
        f.push = { x: dx / long * shove, z: dz / long * shove };
        // Nothing stops the big one; a small one needs a moment.
        if (f.kind !== 'big' && hard > 2) Object.assign(f, { hop: null, up: 0, wait: Math.max(f.wait, 0.75) });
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

    // Out of the jar, at whatever is nearest but what you just hit, if there is anything else.
    function blowOwn(from, events) {
        const room = run.foes.filter(f => f.room === run.here && f !== from).sort((p, q) => far(p, from) - far(q, from));
        const goal = room[0] || from, a = goal === from ? roll() * 6.3 : Math.atan2(goal.x - from.x, goal.z - from.z);
        run.bubbles.push({ x: from.x, y: BUBBLE.y, z: from.z, r: BUBBLE.r, vx: Math.sin(a) * BUBBLE.back, vz: Math.cos(a) * BUBBLE.back, left: BUBBLE.life, yours: true, own: true, from });
        events.push({ type: 'blow', x: from.x, y: BUBBLE.y, z: from.z });
    }

    // The hammer comes down here: whatever is round it, on all sides.
    function slam(at, events) {
        const near = o => far(o, at) - o.r < kit().round;
        events.push({ type: 'slam', x: at.x, z: at.z });
        for (const b of run.bubbles.filter(b => !b.yours && near(b))) sendBack(b, Math.atan2(b.x - at.x, b.z - at.z), events);
        for (const f of run.foes.filter(f => f.room === run.here && near(f))) strike(f, f.x - at.x, f.z - at.z, kit().power, events);
    }

    // The yo-yo: out until it meets something, then back to you.
    function spin(yo, you, dt, events) {
        const home = you.hand || you;
        if (yo.back) {
            const d = far(yo, home), step = kit().speed * 1.2 * dt;
            if (d <= step + 0.3) {
                run.yo = null;
                swung = kit().every;
                return;
            }
            yo.x += (home.x - yo.x) / d * step;
            yo.z += (home.z - yo.z) / d * step;
            return;
        }
        // It bends after what you threw it at, or a hop would always be quicker.
        if (run.foes.includes(yo.at) || run.bubbles.includes(yo.at)) yo.way = Math.atan2(yo.at.x - yo.x, yo.at.z - yo.z);
        const step = kit().speed * dt;
        yo.x += Math.sin(yo.way) * step;
        yo.z += Math.cos(yo.way) * step;
        yo.gone += step;
        const meets = o => far(o, yo) < o.r + 0.24;
        const bubble = run.bubbles.find(b => !b.yours && meets(b)), foe = !bubble && run.foes.find(f => f.room === run.here && meets(f));
        if (bubble) sendBack(bubble, yo.way, events);
        else if (foe) strike(foe, Math.sin(yo.way), Math.cos(yo.way), kit().power, events);
        yo.back = Boolean(bubble || foe) || yo.gone >= kit().out || !fits(CELLAR_ROOMS[run.here], yo.x, yo.z, 0.12);
    }

    // Your goo: hops at what is nearest to it, and trots after you when it is quiet.
    function befriend(pal, you, dt, events) {
        const room = CELLAR_ROOMS[run.here];
        const goal = run.fighting && run.foes.filter(f => f.room === run.here).sort((p, q) => far(p, pal) - far(q, pal))[0];
        if (!goal) {
            const d = far(pal, you);
            pal.hop = null;
            pal.up = d > 1.1 ? Math.abs(Math.sin(run.time * 9)) * 0.18 : 0;
            if (d <= 1.1) return;
            pal.way = Math.atan2(you.x - pal.x, you.z - pal.z);
            const step = Math.min(d - 1.1, dt * (d > 3 ? 9 : 4.4));
            pal.x += Math.sin(pal.way) * step;
            pal.z += Math.cos(pal.way) * step;
            return;
        }
        if (!pal.hop) {
            pal.wait -= dt;
            pal.way = Math.atan2(goal.x - pal.x, goal.z - pal.z);
            if (pal.wait <= 0) pal.hop = { time: 0, speed: Math.min(FRIEND.hopFar, far(goal, pal)) / FRIEND.air };
            return;
        }
        pal.hop.time += dt;
        const share = Math.min(1, pal.hop.time / FRIEND.air);
        pal.up = Math.sin(share * Math.PI) * 0.5;
        const x = pal.x + Math.sin(pal.way) * pal.hop.speed * dt, z = pal.z + Math.cos(pal.way) * pal.hop.speed * dt;
        // Barrels it hops over; walls it doesn't.
        if (Math.abs(x - room.x) < room.w / 2 - pal.r && Math.abs(z - room.z) < room.d / 2 - pal.r) Object.assign(pal, { x, z });
        const met = share > 0.25 && !pal.hop.met && run.foes.find(f => f.room === run.here && far(f, pal) < f.r + pal.r);
        if (met) {
            pal.hop.met = true;
            pal.hop.speed *= -0.6;             // it bounces off
            strike(met, met.x - pal.x, met.z - pal.z, 1, events, 3);
        }
        if (share === 1) Object.assign(pal, { hop: null, up: 0, wait: FRIEND.rest });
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
        run.hearts = run.most;
        run.bubbles.length = 0;
        run.yo = null;
        coming = 0;
        if (run.friend) meet();
        setDoors();
    };
    run.isSafe = () => safe > 0;
    // Your goo waits beside you, wherever you are.
    const meet = (you = CELLAR_ROOMS[0]) => { run.friend = { x: you.x, z: you.z, r: FRIEND.r, up: 0, way: Math.PI, hop: null, wait: 0.8 }; };
    // Something from a stand. It can be swapped until the first fight begins.
    run.arm = (kind = 'joystick') => {
        run.armed = true;
        run.kit = kind;
        setDoors();
    };
    // One of SIDES, or null for nothing.
    run.beside = kind => {
        run.side = kind;
        run.hearts = run.most = kind ? SIDES[kind].hearts : HEARTS;
        run.friend = null;
        if (kind === 'friend') meet();
    };
    // The chest at the end, once the last room is quiet. Gives the seconds it took.
    run.canOpen = () => run.armed && quiet(run.last) && !run.opened;
    run.openChest = () => {
        if (!run.canOpen()) return null;
        run.opened = true;
        return run.time;
    };
    // The nearest creature or bubble to turn to when you swing, or null. facing: only about that way.
    run.nearest = (you, within, facing = null) => [...run.foes.filter(f => f.room === run.here), ...run.bubbles.filter(b => !b.yours)]
        .map(f => ({ f, d: far(f, you) - f.r })).filter(o => o.d < within && (facing === null || turn(Math.atan2(o.f.x - you.x, o.f.z - you.z), facing) < 0.6)).sort((a, b) => a.d - b.d).map(o => o.f)[0] || null;

    // One swing on a screen. at: what it is meant for, which the yo-yo follows. facing: the direction from you, as atan2(x, z). Null when it is too soon.
    run.swing = (you, facing, at = null) => {
        if (!run.armed || run.over || swung > 0) return null;
        const events = [];
        if (run.kit === 'yoyo') {
            if (run.yo) return null;
            const from = you.hand || you;
            run.yo = { x: from.x, z: from.z, way: facing, at, gone: 0, back: false };
            return events;
        }
        swung = kit().every;
        if (kit().late) {
            coming = kit().late;
            return events;
        }
        const inReach = o => far(o, you) - o.r < REACH && (far(o, you) < 0.6 + o.r || turn(Math.atan2(o.x - you.x, o.z - you.z), facing) < WIDE);
        for (const b of run.bubbles.filter(b => !b.yours && inReach(b))) sendBack(b, facing, events);
        for (const f of run.foes.filter(f => f.room === run.here && inReach(f))) strike(f, f.x - you.x, f.z - you.z, kit().power, events);
        return events;
    };
    // In VR: the head of the weapon is here, r wide, and moves fast enough to hurt. The hammer has to
    // land on something, the floor too; the yo-yo is thrown with swing().
    run.strikeAt = (p, r, you) => {
        const events = [];
        if (!run.armed || run.over) return events;
        const near = (o, y) => Math.hypot(o.x - p.x, y - p.y, o.z - p.z) < o.r + r;
        if (run.kit === 'yoyo' || swung > 0 && kit().late) return events;
        if (kit().late) {
            const lands = p.y < 0.3 || run.bubbles.some(b => !b.yours && near(b, b.y)) || run.foes.some(f => f.room === run.here && near(f, f.y + f.up));
            if (!lands) return events;
            swung = kit().every;
            slam(p, events);
            return events;
        }
        for (const b of run.bubbles.filter(b => !b.yours && near(b, b.y))) sendBack(b, Math.atan2(p.x - you.x, p.z - you.z), events);
        for (const f of run.foes.filter(f => f.room === run.here && f.struck <= 0 && near(f, f.y + f.up))) strike(f, f.x - you.x, f.z - you.z, kit().power, events);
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
            if (run.friend) meet(you);
            events.push({ type: 'shut', room: now, first: !run.begun });
            run.begun = true;
        }
        if (coming && !(coming = Math.max(0, coming - dt))) slam(you, events);
        if (run.yo) spin(run.yo, you, dt, events);
        if (run.friend) befriend(run.friend, you, dt, events);
        if (run.fighting) {
            const mine = run.foes.filter(f => f.room === run.here);
            for (const f of mine) {
                f.struck = Math.max(0, f.struck - dt);
                if (f.push.x || f.push.z) {
                    move(f, f.push.x * dt, f.push.z * dt);
                    const slow = Math.exp(-dt * 7);
                    f.push = Math.hypot(f.push.x, f.push.z) < 0.2 ? { x: 0, z: 0 } : { x: f.push.x * slow, z: f.push.z * slow };
                }
                // They go for whichever of you is nearer.
                const pal = run.friend, prey = pal && far(f, pal) < far(f, you) ? pal : you;
                if (f.kind === 'fizz') keepAway(f, prey, dt, events);
                else if (hopAbout(f, prey, dt)) events.push({ type: 'land', kind: f.kind, x: f.x, z: f.z });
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
            const hit = b.yours && run.foes.find(f => f !== b.from && f.room === run.here && far(f, b) < f.r + b.r + 0.1);
            if (hit) strike(hit, b.vx, b.vz, b.own ? 1 : 2, events, OWN);
            const onYou = !b.yours && far(b, you) < BODY + b.r;
            const onPal = !b.yours && run.friend && far(b, run.friend) < run.friend.r + b.r;
            if (onYou) hurt(you, { x: b.x - b.vx, z: b.z - b.vz }, events);
            if (hit || onYou || onPal || b.left <= 0 || !fits(CELLAR_ROOMS[run.here], b.x, b.z, b.r)) {
                run.bubbles.splice(run.bubbles.indexOf(b), 1);
                events.push({ type: 'burst', x: b.x, y: b.y, z: b.z });
            }
        }
        for (const jar of [...run.jars]) if (run.hearts < run.most && !run.over && far(jar, you) < 0.7) {
            run.jars.splice(run.jars.indexOf(jar), 1);
            run.hearts = Math.min(run.most, run.hearts + (run.side ? SIDES[run.side].heal : 2));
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
