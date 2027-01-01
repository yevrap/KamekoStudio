// Drop & Merge's rules and physics, with nothing about the screen in them.

import { dice } from '../../shared/puzzle/weeks.js';
import { JAR, lowest, firstTouch, contain, partsOf, moveJar } from './jar.js';

export { JAR, SHAPES, jarFor, lowest, partsOf } from './jar.js';

export const RADII = [20, 28, 37, 47, 58, 70, 85];
export const BIGGEST = RADII.length - 1;
const GRAVITY = 1500;
const GLOW_REACH = 14;

// Every piece is an even pick of the three smallest. It never looks at the jar.
export const pickPiece = (random = Math.random) => Math.floor(random() * 3);

// Now and then one with an effect comes instead: 'wild' joins with whatever it touches first,
// 'heavy' sinks to the bottom and pops the small ones on its way, 'pop' clears the small ones around it.
export const POP_REACH = 60;
export const RARE = { wild: 25, heavy: 27, pop: 24 };
const ODDS = 1 / 12, SMALL = 2;
export const isRare = kind => typeof kind === 'string' && Object.hasOwn(RARE, kind);
export const sizeOf = kind => (isRare(kind) ? RARE[kind] : RADII[kind]);
/** The three smallest, the only ones 'heavy' and 'pop' can pop. */
export const canPop = p => p.level <= SMALL;
const joins = p => typeof p.level === 'number' && p.level < BIGGEST;
/** What comes after these: never two rare ones in sight at once. */
export function pickNext(others, random = Math.random) {
    if (others.some(isRare) || random() >= ODDS) return pickPiece(random);
    return Object.keys(RARE)[Math.floor(random() * 3)];
}

export function newJar(like) {
    return { shape: like?.shape || 'plain', want: like?.want || 'plain', amount: like?.amount ?? 1, sway: like?.sway || 0, landed: like?.landed || 0, pieces: [], made: 0, drops: 0, full: 0, still: 0, nextId: 1 };
}

export function addPiece(jar, level, x, y, from) {
    const p = {
        id: jar.nextId++, level, x, y, px: x, py: y, vx: 0, vy: 0, turn: 0,
        r: from || sizeOf(level), age: 0, wait: 0.16, fuse: level === BIGGEST ? 0.9 : 0
    };
    jar.pieces.push(p);
    jar.still = 0;
    return p;
}

export function dropPiece(jar, level, x) {
    const r = sizeOf(level), at = Math.max(r, Math.min(JAR.w - r, x));
    // What the aim ringed is what it will pop, however the pile moves while it falls.
    const marks = level === 'pop' || level === 'heavy' ? touched(jar, level, at) : null, stop = landing(jar, level, at).y;
    jar.drops++;
    const p = addPiece(jar, level, at, -r - 14);
    if (marks) { p.marks = marks; p.stop = stop; }
    p.free = p.fell = true;                           // free until it touches something
    return p;
}

// Where a circle dropped at x first touches: { y } of its middle, and what it lands on, or null for the jar itself.
export function landing(jar, level, x) {
    const r = sizeOf(level);
    let y = firstTouch(jar, x, r), on = null;
    if (level !== 'heavy') for (const p of jar.pieces) {
        if (p.free) continue;                         // still on its way down
        const reach = r + p.r, dx = p.x - x;
        if (Math.abs(dx) >= reach) continue;
        const top = p.y - Math.sqrt(reach * reach - dx * dx);
        if (top < y) { y = top; on = p; }
    }
    return { y, on };
}
// The ones it does something to when it lands there, so the aim can show them.
export function touched(jar, level, x) {
    const { y, on } = landing(jar, level, x);
    if (level === 'pop') return smallNear(jar, { x, y, r: sizeOf(level) }).filter(p => !p.free);
    if (level === 'heavy') return jar.pieces.filter(p => !p.free && p.level <= SMALL && p.y < y + p.r && Math.abs(p.x - x) < p.r + sizeOf(level) - 4);
    if (!on) return [];
    return level === 'wild' ? (joins(on) ? [on] : []) : on.level === 'wild' || (on.level === level && level !== BIGGEST) ? [on] : [];
}
/** The ones a circle on its way down will pop, of those still there and still small. */
export const marked = (jar, p) => (p.marks || []).filter(o => o.level <= SMALL && jar.pieces.includes(o));
const smallNear = (jar, at) => jar.pieces.filter(p => p.level <= SMALL && Math.hypot(p.x - at.x, p.y - at.y) < p.r + at.r + POP_REACH);

function grow(p) {
    p.level++;
    p.wait = 0.3;
    if (p.level === BIGGEST) p.fuse = 0.9;
}

function move(jar, h) {
    const all = jar.pieces, parts = partsOf(jar);
    for (const p of all) {
        p.vy += GRAVITY * h;
        if (p.level === 'heavy' && p.hit) p.vy = Math.min(p.vy, 330);
        p.px = p.x; p.py = p.y;
        p.x += p.vx * h; p.y += p.vy * h;
        p.r += (sizeOf(p.level) - p.r) * Math.min(1, h * 12);
    }
    for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < all.length; i++) {
            const a = all[i];
            for (let j = i + 1; j < all.length; j++) {
                const b = all[j];
                const dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r;
                const d2 = dx * dx + dy * dy;
                if (d2 >= reach * reach) continue;
                const d = Math.sqrt(d2) || 0.01;
                a.free = b.free = false;
                if (a.level === 'heavy' || b.level === 'heavy') {
                    // It goes through the pile and only shoves the others aside.
                    const [iron, other, way] = a.level === 'heavy' ? [a, b, 1] : [b, a, -1];
                    iron.hit = true;
                    if (other.level === 'heavy') continue;
                    other.x += way * dx / d * (reach - d) * 0.12;
                    other.y += way * dy / d * (reach - d) * 0.05;
                    continue;
                }
                const ma = a.r * a.r, mb = b.r * b.r;
                const push = (reach - d) * 0.8 / d / (ma + mb);
                a.x -= dx * push * mb; a.y -= dy * push * mb;
                b.x += dx * push * ma; b.y += dy * push * ma;
            }
        }
        for (const p of all) {
            const { y } = p;
            contain(jar, p, parts);
            if (p.y !== y) p.free = false;
        }
    }
    let fastest = 0;
    for (const p of all) {
        p.vx = (p.x - p.px) / h * 0.992;
        p.vy = (p.y - p.py) / h;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 1100) { p.vx *= 1100 / speed; p.vy *= 1100 / speed; }
        // No brake for slow ones: on a slope it would hold them there.
        p.turn += (p.x - p.px) / p.r;
        fastest = Math.max(fastest, speed);
    }
    return fastest;
}

// One sixtieth of a second. Returns what happened, for the screen to show.
export function stepJar(jar) {
    const events = [];
    const dt = 1 / 60;
    const changing = moveJar(jar, dt);
    let fastest = 0;
    for (let i = 0; i < 4; i++) fastest = Math.max(fastest, move(jar, dt / 4));

    for (const p of jar.pieces) {
        p.age += dt; p.wait -= dt;
        if (p.fell && !p.free) { p.fell = false; jar.landed++; }
    }

    const gone = new Set();
    const born = [];
    const all = jar.pieces;
    for (let i = 0; i < all.length; i++) {
        const a = all[i];
        if (gone.has(a) || a.wait > 0 || !joins(a)) continue;
        for (let j = i + 1; j < all.length; j++) {
            const b = all[j];
            if (gone.has(b) || b.wait > 0 || b.level !== a.level) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 2) continue;
            gone.add(a); gone.add(b);
            born.push({ level: a.level + 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: a.r });
            break;
        }
    }

    for (const p of all) {
        if (!isRare(p.level) || gone.has(p)) continue;
        const near = all.filter(o => o !== p && !gone.has(o) && Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r + 2);
        const down = p.y > lowest(jar, p.x, p.r) - 3;
        if (p.level === 'wild') {
            const to = near.filter(joins).sort((a, b) => b.level - a.level)[0];
            if (!to) continue;
            gone.add(p); gone.add(to);
            born.push({ level: to.level + 1, x: to.x, y: to.y, r: to.r, wild: true });
            continue;
        }
        if (p.level === 'pop') {
            if (p.free && !down && !near.length) continue;
            const hit = (p.marks ? marked(jar, p) : smallNear(jar, p)).filter(o => !gone.has(o));
            gone.add(p);
            hit.forEach(o => gone.add(o));
            events.push({ type: 'pop', x: p.x, y: p.y, hit: hit.map(o => ({ x: o.x, y: o.y, level: o.level })) });
            continue;
        }
        // The heavy one: it pops each as it gets there, and the last ones when it stops.
        const end = down || p.y > p.stop - 3 || p.age > 4;
        const hit = p.marks ? marked(jar, p).filter(o => !gone.has(o) && (end || near.includes(o) || o.y < p.y)) : near.filter(o => o.level <= SMALL);
        if (hit.length) {
            hit.forEach(o => gone.add(o));
            events.push({ type: 'pop', x: p.x, y: p.y, hit: hit.map(o => ({ x: o.x, y: o.y, level: o.level })) });
        }
        if (end) {
            gone.add(p);
            events.push({ type: 'thump', x: p.x, y: p.y });
        }
    }

    // The biggest piece grows everything it touches, then leaves the jar.
    for (const t of all) {
        if (t.level !== BIGGEST || gone.has(t)) continue;
        t.fuse -= dt;
        if (t.fuse > 0) continue;
        gone.add(t);
        jar.made++;
        const lit = all.filter(p => p !== t && !gone.has(p) && joins(p) &&
            Math.hypot(p.x - t.x, p.y - t.y) < p.r + t.r + GLOW_REACH);
        lit.forEach(grow);
        events.push({ type: 'glow', x: t.x, y: t.y, lit: lit.map(p => ({ x: p.x, y: p.y, level: p.level })) });
    }

    if (gone.size) jar.pieces = all.filter(p => !gone.has(p));
    for (const b of born) {
        const p = addPiece(jar, b.level, b.x, b.y, b.r);
        contain(jar, p, partsOf(jar));                // the middle of two can be inside a hill or a post
        p.px = p.x; p.py = p.y;
        events.push({ type: 'merge', ...b });
    }

    // Full only counts once the pile has settled above the rim.
    const over = jar.pieces.some(p => p.age > 1 && p.y - p.r < JAR.line);
    const fusing = jar.pieces.some(p => p.level === BIGGEST);
    jar.full = over && !fusing ? jar.full + dt : 0;
    if (jar.full > 1.2) events.push({ type: 'full' });

    jar.still = fastest < 14 && !events.length && !fusing && !over && !changing ? jar.still + dt : 0;
    return events;
}

const NAMES = ['blue', 'pink', 'yellow', 'green', 'purple', 'orange'];
// A week's levels, from small to big: how many to make of which size.
const LADDER = [[[3, 4], [4, 1]], [[4, 2], [3, 6]], [[4, 3], [3, 8]], [[5, 1], [4, 3]], [[5, 2], [4, 4]], [[6, 1], [5, 3]], [[6, 2], [5, 4]]];
export function goalFor(week, n) {
    const random = dice(week, n), step = LADDER[n < LADDER.length ? n : Math.floor(random() * LADDER.length)];
    // The first choice is as likely again as the second.
    const [size, need] = step[random() < 0.66 ? 0 : 1];
    if (size === BIGGEST) return { kind: size, need, say: (left, more) => (more ? `Make the biggest circle ${left === 1 ? 'once' : left + ' times'} more` : left === 1 ? 'Make the biggest circle' : `Make the biggest circle ${left} times`) };
    const name = NAMES[size];
    return { kind: size, need, say: (left, more) => (more ? `Make ${left === 1 ? 'one' : left} more ${name} circle${left === 1 ? '' : 's'}` : left === 1 ? `Make ${size === 5 ? 'an' : 'a'} ${name} circle` : `Make ${left} ${name} circles`) };
}
