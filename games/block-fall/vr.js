// Block Fall's board in VR: thick blocks you pick up and put into place.
// shared/3d/puzzle-room.js puts it in front of you and passes on your hands. Places are in
// blocks, as in gameplay.js.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { COLS, ROWS, turned, widthOf, heightOf, toneOf } from './rules.js';
import { SMALL, DIAL, DOT } from './gameplay.js';
import { faces, EYE } from './faces.js';
import { PROGRESS, TURN } from './draw.js';
import { BAR, buildBar } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';
import * as solids from '../../shared/3d/solids.js';

export { createGame } from './gameplay.js';
export const id = 'blockFall', unit = 1, scale = 0.06;
export const area = { x0: 0, y0: -BAR, x1: COLS + 4.2, y1: ROWS };

const { many, slab, roundedBox } = solids;
const GAP = 0.045, DEEP = 0.36;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// One block for each way its neighbors can join it: closed sides stop short, open ones reach over.
function blockShape(joined) {
    const [l, r, t, b] = SIDES.map((_, i) => Boolean(joined & 1 << i));
    const near = a => (a ? -0.01 : GAP), round = (a, c) => (a || c ? 0 : 0.12);
    return slab(roundedBox(near(l), near(t), 1 - near(r), 1 - near(b), [round(l, t), round(r, t), round(r, b), round(l, b)]), DEEP, 0.001).translate(-0.5, 0.5, 0);
}

export function build(group, palette) {
    const kinds = Array.from({ length: 16 }, (_, joined) => many(blockShape(joined), COLS * ROWS + 24));
    const edges = many(slab(roundedBox(-0.56, -0.56, 0.56, 0.56, 0.14), 0.1, 0.01), 8, { flat: true });
    const lit = many(new THREE.PlaneGeometry(1, 1), COLS * ROWS, { flat: true, opacity: 0.28 });
    const cells = many(slab(roundedBox(0.03, 0.03, 0.97, 0.97, 0.1), 0.06, 0.01), COLS * ROWS);
    const back = many(slab(roundedBox(-0.12, -0.12, COLS + 0.12, ROWS + 0.12, 0.2), 0.2), 1);
    const signs = many(slab(TURN, 0.06, 0.005), 3, { flat: true });
    const dials = many(new THREE.CylinderGeometry(DIAL, DIAL, 0.08, 48).rotateX(Math.PI / 2), 3);
    // Round eyes, and one arc for closed eyes and smiles.
    const dots = many(new THREE.CircleGeometry(1, 16), COLS * ROWS * 4, { flat: true });
    const arcs = many(new THREE.TorusGeometry(1, 0.32, 5, 12, Math.PI * 0.84).rotateZ(Math.PI * 0.08), COLS * ROWS * 3, { flat: true });
    const moving = [...kinds, edges, lit, signs, dials, dots, arcs];
    group.add(...[...moving, cells, back].map(m => m.mesh));
    back.add({ x: 0, y: 0, z: -0.09, tone: palette.ground });
    for (let i = 0; i < COLS * ROWS; i++) cells.add({ x: i % COLS, y: Math.floor(i / COLS), z: -0.04, tone: palette.board });
    const bar = buildBar(solids, group, palette, PROGRESS);
    back.done();
    cells.done();

    // A shape, its blocks run together. list: [x, y] of each block.
    function blocks(list, tone, z, { x = 0, y = 0, k = 1, turn = 0, midX = 0, midY = 0, edge = false } = {}) {
        const has = new Set(list.map(([a, b]) => `${a},${b}`)), cos = Math.cos(turn) * k, sin = Math.sin(turn) * k;
        for (const [a, b] of list) {
            let joined = 0;
            SIDES.forEach(([dx, dy], i) => { if (has.has(`${a + dx},${b + dy}`)) joined |= 1 << i; });
            const px = a + 0.5 - midX, py = b + 0.5 - midY;
            const spot = { x: x + px * cos - py * sin, y: y + px * sin + py * cos, turn, k };
            kinds[joined].add({ ...spot, z, tone });
            if (edge) edges.add({ ...spot, z: z - 0.12, tone: palette.bright });
        }
    }
    const shape = (cells, x, y, k, tone, z, more) => blocks(cells, tone, z, { x, y, k, midX: widthOf(cells) / 2, midY: heightOf(cells) / 2, ...more });

    return function show(g, fx, over) {
        moving.forEach(m => m.reset());
        bar(g.progress());
        const hand = g.inHand(), target = hand && hand.target, going = g.preview().cells;
        const pieces = new Map();
        g.board.forEach((block, i) => {
            if (!block) return;
            const c = i % COLS, r = Math.floor(i / COLS);
            if (g.clearing.includes(i)) {
                const k = g.goingAt(c);
                if (k) shape([[0, 0]], c + 0.5, r + 0.5, k, k < 1 ? palette.bright : colorOf(palette, block.color), DEEP);
                return;
            }
            if (!pieces.has(block.id)) pieces.set(block.id, { tone: block.color, fall: g.offset[i], list: [] });
            pieces.get(block.id).list.push([c, r]);
        });
        for (const [key, p] of pieces) {
            const big = g.swell(key);
            blocks(p.list, colorOf(palette, p.tone), DEEP, big ? { x: big.x, y: big.y, midX: big.x, midY: big.y, k: big.k } : { y: p.fall });
        }
        const n = over && over.x > COLS + 0.1 ? Math.floor(over.y / ROWS * 3) : -1;
        for (const i of going) lit.add({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5, z: DEEP + 0.02, tone: palette.bright });
        for (const i of [0, 1, 2]) {
            const { x, y, turn, arrow } = g.dial(i);
            dials.add({ x, y, z: 0, tone: palette.board });
            dots.add({ x: x + Math.sin(turn) * DOT.far, y: y - Math.cos(turn) * DOT.far, z: 0.05, k: DOT.r, tone: palette.frame });
            if (arrow) signs.add({ x, y, z: 0.12, tone: palette.frame });
        }
        g.tray.forEach((t, i) => {
            if (!t || (g.drag?.moved && g.drag.slot === i)) return;
            const { x, y, turn, alpha } = g.waitingLook(i);
            shape(turned(t.shape, t.turns), x, y, SMALL * (n === i ? 1.12 : 1) * (0.5 + alpha / 2), colorOf(palette, toneOf(t.shape)), DEEP, { turn });
        });
        // In its place with a white edge means it will go here; otherwise it floats in front.
        if (hand) shape(hand.cells, hand.x, hand.y, hand.size, colorOf(palette, hand.tone), target ? DEEP + 0.08 : DEEP + 0.7, { edge: Boolean(target) });
        for (const f of faces(g)) {
            const z = (f.hand ? (target ? DEEP + 0.08 : DEEP + 0.7) : DEEP) + 0.025, cos = Math.cos(f.turn), sin = Math.sin(f.turn);
            const put = (kind, dx, dy, more) => kind.add({ x: f.x + (dx * cos - dy * sin) * f.k, y: f.y + (dx * sin + dy * cos) * f.k, z, turn: f.turn, tone: palette.ground, ...more });
            const big = f.big || 1, tall = 0.14 + 0.86 * f.open;
            for (const side of [-EYE.apart, EYE.apart]) {
                if (f.mood === 'awake') {
                    put(dots, side * big, -0.02, { wide: EYE.r * big * f.k, tall: EYE.r * big * tall * f.k, deep: 1, tone: palette.eye });
                    put(dots, side * big + f.look[0] * big, -0.02 + f.look[1] * big * tall, { z: z + 0.008, wide: EYE.pupil * big * f.k, tall: EYE.pupil * big * tall * f.k, deep: 1, tone: palette.pupil });
                }
                else put(arcs, side, f.mood === 'happy' ? 0.03 : -0.04, { k: 0.08 * f.k, turn: f.turn + (f.mood === 'happy' ? 0 : Math.PI) });
            }
            if (f.mood === 'happy') put(arcs, 0, 0.07, { k: 0.085 * f.k, turn: f.turn + Math.PI });
        }
        moving.forEach(m => m.done());
    };
}
