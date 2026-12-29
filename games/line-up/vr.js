// Line Up's board in VR: thick shapes on lit squares. shared/3d/puzzle-room.js puts it in front
// of you and passes on your hands. Places are in tiles, as in gameplay.js.
import { COLS, ROWS, FULL } from './rules.js';
import { BAR } from './gameplay.js';
import { PROGRESS, OUTLINES, tileLook, sparkAt } from './draw.js';
import { mix, colorOf } from '../../shared/puzzle/palette.js';
import { many, slab, roundedBox } from '../../shared/3d/solids.js';

export { createGame } from './gameplay.js';
export const id = 'lineUp', unit = 1, scale = 0.076;
export const area = { x0: 0, y0: -BAR, x1: COLS, y1: ROWS };

const R = 0.34;
const circle = Array.from({ length: 40 }, (_, i) => [Math.cos(i * Math.PI / 20) * 0.92, Math.sin(i * Math.PI / 20) * 0.92]);

export function build(group, palette) {
    const squares = many(slab(roundedBox(0.04, 0.04, 0.96, 0.96, 0.13), 0.14), COLS * ROWS);
    const frames = many(slab(roundedBox(-0.48, -0.48, 0.48, 0.48, 0.15), 0.05, 0.02), 3, { flat: true });
    const kinds = OUTLINES.map(points => many(slab((points || circle).map(([x, y]) => [x * R, y * R]), 0.2), COLS * ROWS));
    // One unit long from its left end, so filling it is only a stretch.
    const bar = many(slab(roundedBox(0, -PROGRESS.r, 1, PROGRESS.r, 0.02), 0.08, 0.01), 2, { flat: true });
    const all = [bar, squares, frames, ...kinds];
    group.add(...all.map(m => m.mesh));

    // over: where a hand points, in tiles, or null.
    return function show(g, fx, over) {
        all.forEach(m => m.reset());
        const c = over ? Math.floor(over.x) : -1, r = over ? Math.floor(over.y) : -1;
        const near = g.phase === 'idle' && c >= 0 && r >= 0 && c < COLS && r < ROWS ? r * COLS + c : -1;
        g.squares.forEach((square, i) => {
            if (square < 0) return;
            squares.add({ x: i % COLS, y: Math.floor(i / COLS), z: -0.06, tone: mix(palette.square, palette.lit, g.glow[i] / FULL) });
        });
        const long = PROGRESS.x1 - PROGRESS.x0, got = g.progress();
        bar.add({ x: PROGRESS.x0, y: PROGRESS.y, z: 0, wide: long, tall: 1, deep: 1, tone: palette.board });
        if (got > 0) bar.add({ x: PROGRESS.x0, y: PROGRESS.y, z: 0.03, wide: long * got, tall: 1, deep: 1, tone: palette.tones[3] });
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
        for (const i of new Set([near, g.picked])) if (i >= 0) frames.add({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5, z: i === g.picked ? 0.0 : -0.04, k: i === g.picked ? 1.04 : 1, tone: i === g.picked ? palette.bright : palette.wall });
        for (const s of g.sparks) if (s.t >= 0) fx.dot({ ...sparkAt(s), z: 0.5, size: 0.09, tone: palette.bright });
        all.forEach(m => m.done());
    };
}
