// Line Up's board in VR: thick shapes on squares to pop. shared/3d/puzzle-room.js puts it in front
// of you and passes on your hands. Places are in tiles, as in gameplay.js.
import { COLS, ROWS } from './rules.js';
import { PROGRESS, OUTLINES, layersOf, tileLook, flightOf, awaited, bloomLook, STAR } from './draw.js';
import { colorOf } from '../../shared/puzzle/palette.js';
import { BAR, buildBar } from '../../shared/puzzle/bar.js';
import * as solids from '../../shared/3d/solids.js';

export { createGame } from './gameplay.js';
export const id = 'lineUp', unit = 1, scale = 0.076;
export const area = { x0: 0, y0: -BAR, x1: COLS, y1: ROWS };

const { many, slab, roundedBox } = solids;
const R = 0.34;
const circle = Array.from({ length: 40 }, (_, i) => [Math.cos(i * Math.PI / 20) * 0.92, Math.sin(i * Math.PI / 20) * 0.92]);

export function build(group, palette) {
    const squares = many(slab(roundedBox(-0.46, -0.46, 0.46, 0.46, 0.13), 0.14), COLS * ROWS * 2);
    const frames = many(slab(roundedBox(-0.48, -0.48, 0.48, 0.48, 0.15), 0.05, 0.02), 40, { flat: true });
    const beams = many(slab(roundedBox(-0.5, -0.5, 0.5, 0.5, 0.1), 0.05, 0.01), 60, { flat: true });
    const kinds = OUTLINES.map(points => many(slab((points || circle).map(([x, y]) => [x * R, y * R]), 0.2), COLS * ROWS * 2));
    const points = Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? 0.42 : 1; return [Math.sin(i * Math.PI / 4) * r, -Math.cos(i * Math.PI / 4) * r]; });
    const gold = many(slab(points, 0.3), 1);
    const bar = buildBar(solids, group, palette, PROGRESS);
    const all = [squares, frames, beams, gold, ...kinds];
    group.add(...all.map(m => m.mesh));

    // over: where a hand points, in tiles, or null.
    return function show(g, fx, over) {
        all.forEach(m => m.reset());
        const c = over ? Math.floor(over.x) : -1, r = over ? Math.floor(over.y) : -1;
        const near = g.phase === 'idle' && c >= 0 && r >= 0 && c < COLS && r < ROWS ? r * COLS + c : -1;
        g.squares.forEach((square, i) => {
            if (square < 0) return;
            // A double square is a bright plate with a smaller one on it, which reads as a frame.
            const { plate, frame } = layersOf(g.shown[i]), place = { x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5 }, k = plate * (1 - frame * 0.17);
            if (plate) squares.add({ ...place, z: -0.06 + frame * 0.03, wide: k, tall: k, deep: 1, tone: palette.plate });
            if (frame) squares.add({ ...place, z: -0.06, wide: frame, tall: frame, deep: 1, tone: palette.frame });
        });
        if (g.phase !== 'done' || g.clock < 1) bar(g.progress());
        else bar(-1);
        const clearing = new Set(g.clearing);
        g.tiles.forEach((_, i) => {
            const { x, y, k, squash, turn } = tileLook(g, i, clearing);
            // Tiles above the board grow as they fall into it.
            const size = k * Math.min(1, (y + 0.4) / 0.6);
            if (size <= 0.01) return;
            kinds[g.board[i]].add({
                x, y, turn, wide: size * (1 + squash), tall: size * (1 - squash), deep: size,
                z: 0.24 + (i === g.picked ? 0.35 : i === near ? 0.12 : 0), tone: colorOf(palette, g.board[i])
            });
        });
        const bloom = bloomLook(g);
        for (const { x, y, k, turn, kind } of bloom.shapes) kinds[kind].add({ x, y, z: 0.24, k: k / R, turn, tone: colorOf(palette, kind) });
        if (bloom.star) gold.add({ x: COLS / 2, y: ROWS / 2, z: 0.3, k: STAR * bloom.star, tone: palette.star });
        for (const i of new Set([near, g.picked])) if (i >= 0) frames.add({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5, z: i === g.picked ? 0.0 : -0.04, k: i === g.picked ? 1.04 : 1, tone: i === g.picked ? palette.bright : palette.wall });
        for (const { i, kind } of awaited(g)) frames.add({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5, z: -0.1, k: 1.13, tone: colorOf(palette, kind) });
        for (const { x0, y0, x1, y1, left, kind } of g.beams) {
            const spot = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, turn: Math.atan2(y1 - y0, x1 - x0), wide: Math.hypot(x1 - x0, y1 - y0) };
            beams.add({ ...spot, z: 0.3, tall: 0.24 * left, deep: 1, tone: colorOf(palette, kind) });
            beams.add({ ...spot, z: 0.36, tall: 0.09 * left, deep: 1, tone: palette.bright });
        }
        for (const s of g.sparks) flightOf(s).forEach(({ x, y, size }, k) => {
            if (k) fx.dot({ x, y, z: 0.5, size: size * 0.6, tone: colorOf(palette, s.kind) });
            else kinds[s.kind].add({ x, y, z: 0.55, k: size / R, tone: colorOf(palette, s.kind) });
        });
        all.forEach(m => m.done());
    };
}
