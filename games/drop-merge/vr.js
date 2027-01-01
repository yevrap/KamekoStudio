// Drop & Merge's jar in VR, with round pieces. shared/3d/puzzle-room.js puts it in front of you
// and passes on your hands. Places are in the jar's own units, as in gameplay.js.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { JAR, BIGGEST, lowest, partsOf } from './rules.js';
import { HEADROOM } from './gameplay.js';
import { PROGRESS, pulse, toneOf } from './draw.js';
import { colorOf } from '../../shared/puzzle/palette.js';
import { buildBar } from '../../shared/puzzle/bar.js';
import * as solids from '../../shared/3d/solids.js';

export { createGame } from './gameplay.js';
export const id = 'dropMerge', unit = 45, scale = 0.00104;
export const front = 0.1;                 // meters the jar stands out towards you
export const area = { x0: -5, y0: -HEADROOM, x1: JAR.w + 5, y1: JAR.h + 5 };

const { many } = solids;
const DEEP = 90, WALL = 8, STEPS = 30;

// The mark on the front of each piece, as on the flat page: a dot, a ring, then a shape
// with one more corner each time. The biggest has none.
const marks = level => (level ? new THREE.TorusGeometry(0.36, 0.045, 6, level < 2 ? 32 : level + 1).rotateZ(Math.PI / 2) : new THREE.SphereGeometry(0.22, 16, 12).scale(1, 1, 0.4));

export function build(group, palette) {
    const balls = many(new THREE.SphereGeometry(1, 40, 28), 260);
    const signs = Array.from({ length: BIGGEST }, (_, level) => many(marks(level), 120, { flat: true }));
    const dots = many(new THREE.SphereGeometry(2.4, 8, 6), 40, { flat: true });
    const rings = many(new THREE.TorusGeometry(1, 0.05, 8, 48), 40, { flat: true });
    // What tells the rare ones apart: beads of every color, two arrows down, and spikes.
    const beads = many(new THREE.SphereGeometry(1, 16, 12), 60, { flat: true });
    const arrows = many(new THREE.ConeGeometry(0.4, 0.36, 3).rotateX(Math.PI).scale(1, 1, 0.3), 12, { flat: true });
    const spikes = many(new THREE.ConeGeometry(0.2, 0.42, 8), 80);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const jar = many(box, 3), floor = many(box, STEPS), bars = many(box, 2), beams = many(box, 20, { flat: true }), panes = many(box, 2, { flat: true, opacity: 0.55 });
    // Posts and the round ends of bars, and bumps that come out of a wall.
    const posts = many(new THREE.CylinderGeometry(1, 1, DEEP * 2, 40).rotateX(Math.PI / 2), 4);
    const bumps = many(new THREE.CylinderGeometry(1, 1, DEEP * 2, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2), 2);
    const moving = [balls, dots, rings, beads, arrows, spikes, floor, bars, beams, posts, bumps, ...signs];
    const all = [...moving, jar, panes];
    group.add(...all.map(m => m.mesh));
    const bar = buildBar(solids, group, palette, PROGRESS);

    // Glass behind, and an open front, so a hand can reach over the rim.
    panes.add({ x: JAR.w / 2, y: JAR.h / 2, z: -DEEP, wide: JAR.w, tall: JAR.h, deep: 2, tone: palette.board });
    for (const x of [-WALL / 2, JAR.w + WALL / 2]) jar.add({ x, y: JAR.h / 2, z: 0, wide: WALL, tall: JAR.h + WALL * 2, deep: DEEP * 2, tone: palette.wall });
    jar.done();
    panes.done();

    const faint = new THREE.Color(), behind = new THREE.Color(palette.board);
    const ball = (level, x, y, r, turn = 0, z = 0, clear = 1) => {
        const spiky = level === 'pop';
        balls.add({ x, y, z, k: (r - 0.6) * (spiky ? 0.8 : 1), tone: clear < 1 ? faint.set(colorOf(palette, toneOf(level))).lerp(behind, 1 - clear) : colorOf(palette, toneOf(level)) });
        if (level === 'wild') for (let i = 0; i < 6; i++) {
            const a = turn + i * Math.PI / 3;
            beads.add({ x: x + Math.cos(a) * r * 0.58, y: y + Math.sin(a) * r * 0.58, z: z + r * 0.72, k: r * 0.25, tone: palette.tones[[0, 4, 1, 5, 2, 3][i]] });
        }
        if (level === 'heavy') for (const down of [-0.24, 0.2]) arrows.add({ x, y: y + down * r, z: z + r * 0.98, k: r, tone: palette.bright });
        if (spiky) for (let i = 0; i < 10; i++) {
            const a = turn + i * Math.PI / 5;
            spikes.add({ x: x + Math.sin(a) * r * 0.86, y: y - Math.cos(a) * r * 0.86, z, k: r, turn: a, tone: palette.star });
        }
        if (level < BIGGEST) signs[level].add({ x, y, z: z + r * 0.92, k: r, turn, tone: palette.ground });
    };
    return function show(g) {
        moving.forEach(m => m.reset());
        // The floor in short planks, so it can take any shape.
        for (let i = 0; i < STEPS; i++) {
            const wide = JAR.w / STEPS, x = i * wide, a = lowest(g.jar, x), b = lowest(g.jar, x + wide), turn = Math.atan2(b - a, wide);
            floor.add({ x: x + wide / 2, y: (a + b) / 2 + WALL / 2 / Math.cos(turn), wide: Math.hypot(wide, b - a) + 1, tall: WALL, deep: DEEP * 2, turn, tone: palette.wall });
        }
        const parts = partsOf(g.jar), tone = palette.wall, post = (x, y, r) => posts.add({ x, y, z: 0, k: r, deep: 1, tone });
        for (const c of parts.circles) {
            if (c.x > 0 && c.x < JAR.w) post(c.x, c.y, c.r);
            else bumps.add({ x: c.x, y: c.y, z: 0, k: c.r, deep: 1, turn: c.x ? Math.PI : 0, tone });
        }
        for (const b of parts.bars) {
            const dx = b.x1 - b.x0, dy = b.y1 - b.y0;
            bars.add({ x: b.x0 + dx / 2, y: b.y0 + dy / 2, wide: Math.hypot(dx, dy), tall: b.r * 2, deep: DEEP * 2 - 1, turn: Math.atan2(dy, dx), tone });
            post(b.x0, b.y0, b.r);
            post(b.x1, b.y1, b.r);
        }
        bar(g.progress());
        if (!g.leaving.length) {
            const { x, y, r } = g.inHand();
            const to = g.target(), tone = colorOf(palette, toneOf(g.held));
            for (let at = g.flow % 19; at < to.y - to.r; at += 19) dots.add({ x: to.x, y: at, k: to.ready, tone });
            if (to.ready) rings.add({ x: to.x, y: to.y, k: (to.r - 1) * to.ready, tone });
            if (to.ready === 1) for (const p of to.hits) rings.add({ x: p.x, y: p.y, z: p.r * 0.6, k: p.r * g.beat(), tone: palette.bright });
            ball(g.held, x, y, r);
        }
        // Shown by size, because they can't be see-through here.
        for (const { level, x, y, r, seen } of g.waiting()) if (seen > 0.02) ball(level, x, y, r * (0.5 + seen * 0.55) * Math.min(1, seen * 3));
        for (const p of g.doomed()) rings.add({ x: p.x, y: p.y, z: p.r * 0.6, k: p.r * g.beat(), tone: palette.bright });
        for (const b of g.beams) {
            const dx = b.x1 - b.x0, dy = b.y1 - b.y0;
            beams.add({ x: b.x0 + dx / 2, y: b.y0 + dy / 2, z: 30, wide: Math.hypot(dx, dy), tall: 7 * b.left, deep: 5, turn: Math.atan2(dy, dx), tone: palette.star });
        }
        for (const p of g.jar.pieces) ball(p.level, p.x, p.y - g.lifted(p), p.r * pulse(p), p.turn, 0, g.clear(p));
        for (const p of g.leaving) ball(p.level, p.x, p.y, p.r, p.turn);
        moving.forEach(m => m.done());
    };
}
