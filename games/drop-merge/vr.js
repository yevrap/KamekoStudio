// Drop & Merge's jar in VR, with round pieces. shared/3d/puzzle-room.js puts it in front of you
// and passes on your hands. Places are in the jar's own units, as in gameplay.js.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { JAR, RADII, BIGGEST } from './rules.js';
import { HEADROOM } from './gameplay.js';
import { PROGRESS, pulse } from './draw.js';
import { colorOf } from '../../shared/puzzle/palette.js';
import { buildBar } from '../../shared/puzzle/bar.js';
import * as solids from '../../shared/3d/solids.js';

export { createGame } from './gameplay.js';
export const id = 'dropMerge', unit = 45, scale = 0.00104;
export const front = 0.1;                 // meters the jar stands out towards you
export const area = { x0: -5, y0: -HEADROOM, x1: JAR.w + 5, y1: JAR.h + 5 };

const { many } = solids;
const DEEP = 90, WALL = 8;

// The mark on the front of each piece, as on the flat page: a dot, a ring, then a shape
// with one more corner each time. The biggest has none.
const marks = level => (level ? new THREE.TorusGeometry(0.36, 0.045, 6, level < 2 ? 32 : level + 1).rotateZ(Math.PI / 2) : new THREE.SphereGeometry(0.22, 16, 12).scale(1, 1, 0.4));

export function build(group, palette) {
    const balls = many(new THREE.SphereGeometry(1, 40, 28), 260);
    const signs = Array.from({ length: BIGGEST }, (_, level) => many(marks(level), 120, { flat: true }));
    const dots = many(new THREE.SphereGeometry(2, 8, 6), 40, { flat: true });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const jar = many(box, 4), panes = many(box, 2, { flat: true, opacity: 0.55 });
    const all = [balls, dots, jar, panes, ...signs];
    group.add(...all.map(m => m.mesh));
    const bar = buildBar(solids, group, palette, PROGRESS);

    // Glass behind, and an open front, so a hand can reach over the rim.
    panes.add({ x: JAR.w / 2, y: JAR.h / 2, z: -DEEP, wide: JAR.w, tall: JAR.h, deep: 2, tone: palette.board });
    for (const x of [-WALL / 2, JAR.w + WALL / 2]) jar.add({ x, y: JAR.h / 2, z: 0, wide: WALL, tall: JAR.h + WALL * 2, deep: DEEP * 2, tone: palette.wall });
    jar.add({ x: JAR.w / 2, y: JAR.h + WALL / 2, z: 0, wide: JAR.w, tall: WALL, deep: DEEP * 2, tone: palette.wall });
    jar.done();
    panes.done();

    const ball = (level, x, y, r, turn = 0, z = 0) => {
        balls.add({ x, y, z, k: r - 0.6, tone: colorOf(palette, level) });
        if (level < BIGGEST) signs[level].add({ x, y, z: z + r * 0.92, k: r, turn, tone: palette.ground });
    };
    return function show(g) {
        [balls, dots, ...signs].forEach(m => m.reset());
        bar(g.progress());
        if (!g.leaving.length) {
            const { x, y, ready } = g.inHand();
            for (let i = 0; i < 26; i++) dots.add({ x, y: 10 + i * 19, tone: palette.wall });
            ball(g.held, x, y, RADII[g.held] * (0.35 + ready * 0.65));
        }
        const left = g.aim > JAR.w * 0.6;
        g.queue.forEach((level, i) => ball(level, left ? 14 + i * 34 : JAR.w - 14 - i * 34, 40 - HEADROOM, i ? 10 : 14));
        for (const p of g.jar.pieces) ball(p.level, p.x, p.y - g.lifted(p), p.r * pulse(p), p.turn);
        for (const p of g.leaving) ball(p.level, p.x, p.y, p.r, p.turn);
        [balls, dots, ...signs].forEach(m => m.done());
    };
}
