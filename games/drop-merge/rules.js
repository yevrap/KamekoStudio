// Drop & Merge's rules and physics, with nothing about the screen in them.

import { dice } from '../../shared/puzzle/weeks.js';

export const JAR = { w: 360, h: 500, line: 0 };
export const RADII = [20, 28, 37, 47, 58, 70, 85];
export const BIGGEST = RADII.length - 1;
const GRAVITY = 1500;
const GLOW_REACH = 14;

// Every piece is an even pick of the three smallest. It never looks at the jar.
export const pickPiece = (random = Math.random) => Math.floor(random() * 3);

export function newJar() {
    return { pieces: [], made: 0, drops: 0, full: 0, still: 0, nextId: 1 };
}

export function addPiece(jar, level, x, y, from) {
    const p = {
        id: jar.nextId++, level, x, y, px: x, py: y, vx: 0, vy: 0, turn: 0,
        r: from || RADII[level], age: 0, wait: 0.16, fuse: level === BIGGEST ? 0.9 : 0
    };
    jar.pieces.push(p);
    jar.still = 0;
    return p;
}

export function dropPiece(jar, level, x) {
    const r = RADII[level];
    jar.drops++;
    return addPiece(jar, level, Math.max(r, Math.min(JAR.w - r, x)), -r - 14);
}

function grow(p) {
    p.level++;
    p.wait = 0.3;
    if (p.level === BIGGEST) p.fuse = 0.9;
}

function move(jar, h) {
    const all = jar.pieces;
    for (const p of all) {
        p.vy += GRAVITY * h;
        p.px = p.x; p.py = p.y;
        p.x += p.vx * h; p.y += p.vy * h;
        p.r += (RADII[p.level] - p.r) * Math.min(1, h * 12);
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
                const ma = a.r * a.r, mb = b.r * b.r;
                const push = (reach - d) * 0.8 / d / (ma + mb);
                a.x -= dx * push * mb; a.y -= dy * push * mb;
                b.x += dx * push * ma; b.y += dy * push * ma;
            }
        }
        for (const p of all) {
            p.x = Math.max(p.r, Math.min(JAR.w - p.r, p.x));
            p.y = Math.min(JAR.h - p.r, p.y);
        }
    }
    let fastest = 0;
    for (const p of all) {
        p.vx = (p.x - p.px) / h * 0.992;
        p.vy = (p.y - p.py) / h;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 1100) { p.vx *= 1100 / speed; p.vy *= 1100 / speed; }
        if (speed < 5) { p.vx *= 0.5; p.vy *= 0.5; }
        p.turn += (p.x - p.px) / p.r;
        fastest = Math.max(fastest, speed);
    }
    return fastest;
}

// One sixtieth of a second. Returns what happened, for the screen to show.
export function stepJar(jar) {
    const events = [];
    const dt = 1 / 60;
    let fastest = 0;
    for (let i = 0; i < 4; i++) fastest = Math.max(fastest, move(jar, dt / 4));

    for (const p of jar.pieces) { p.age += dt; p.wait -= dt; }

    const gone = new Set();
    const born = [];
    const all = jar.pieces;
    for (let i = 0; i < all.length; i++) {
        const a = all[i];
        if (gone.has(a) || a.wait > 0 || a.level === BIGGEST) continue;
        for (let j = i + 1; j < all.length; j++) {
            const b = all[j];
            if (gone.has(b) || b.wait > 0 || b.level !== a.level) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 2) continue;
            gone.add(a); gone.add(b);
            born.push({ level: a.level + 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: a.r });
            break;
        }
    }

    // The biggest piece grows everything it touches, then leaves the jar.
    for (const t of all) {
        if (t.level !== BIGGEST || gone.has(t)) continue;
        t.fuse -= dt;
        if (t.fuse > 0) continue;
        gone.add(t);
        jar.made++;
        const lit = all.filter(p => p !== t && !gone.has(p) && p.level < BIGGEST &&
            Math.hypot(p.x - t.x, p.y - t.y) < p.r + t.r + GLOW_REACH);
        lit.forEach(grow);
        events.push({ type: 'glow', x: t.x, y: t.y, lit: lit.map(p => ({ x: p.x, y: p.y, level: p.level })) });
    }

    if (gone.size) jar.pieces = all.filter(p => !gone.has(p));
    for (const b of born) {
        addPiece(jar, b.level, b.x, b.y, b.r);
        events.push({ type: 'merge', ...b });
    }

    // Full only counts once the pile has settled above the rim.
    const over = jar.pieces.some(p => p.age > 1 && p.y - p.r < JAR.line);
    const fusing = jar.pieces.some(p => p.level === BIGGEST);
    jar.full = over && !fusing ? jar.full + dt : 0;
    if (jar.full > 1.2) events.push({ type: 'full' });

    jar.still = fastest < 14 && !events.length && !fusing && !over ? jar.still + dt : 0;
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
