import { COLS, ROWS, FULL, PLAIN, popsLeft } from './rules.js';
import { CLEAR } from './gameplay.js';
import { BAR, drawBar } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';

// The outline of each shape, within one unit of its middle. The first is a circle. VR uses it too.
export const OUTLINES = [
    null,
    [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]],
    [[0, -0.95], [1, 0.78], [-1, 0.78]],
    [[0, -1.12], [0.86, 0], [0, 1.12], [-0.86, 0]],
    [[-0.52, -0.9], [0.52, -0.9], [1.04, 0], [0.52, 0.9], [-0.52, 0.9], [-1.04, 0]]
];
function shape(ctx, kind, r) {
    ctx.beginPath();
    if (OUTLINES[kind]) OUTLINES[kind].forEach(([x, y]) => ctx.lineTo(x * r, y * r));
    else ctx.arc(0, 0, r * 0.92, 0, 7);
    ctx.closePath();
    ctx.fill();
}

// Where and how big a tile is right now, for the flat page and for VR.
export function tileLook(g, i, clearing) {
    const t = g.tiles[i];
    let k = g.phase === 'done' ? Math.max(0, 1 - g.clock / 0.6) : 1;
    if (clearing.has(i)) { const p = Math.min(1, g.clock / CLEAR); k *= p < 0.3 ? 1 + p * 0.6 : (1 - p) * 1.6; }
    const squash = t.land ? Math.sin(t.land / 0.18 * Math.PI) * 0.12 : 0;
    const hinted = g.tip && (i === g.tip.a || i === g.tip.b);
    return {
        x: i % COLS + 0.5 + t.dx, y: Math.floor(i / COLS) + 0.5 + t.dy + squash * 0.4,
        k: k * (i === g.picked ? 1.12 : 1), squash, turn: hinted ? Math.sin(g.clock * 7) * 0.1 : g.waving(i)
    };
}
export function sparkAt(s) {
    const ax = s.from % COLS + 0.5, ay = Math.floor(s.from / COLS) + 0.5, bx = s.to % COLS + 0.5, by = Math.floor(s.to / COLS) + 0.5;
    const t = s.t * s.t * (3 - 2 * s.t), arc = Math.sin(t * Math.PI);
    return { x: ax + (bx - ax) * t + arc * s.bend * 0.5, y: ay + (by - ay) * t - arc };
}

// The two layers of a square, from 1 (there) to 0 (popped): the plate, and a double one's frame.
// VR uses it too.
export const layersOf = v => ({ plate: Math.max(0, Math.min(1, FULL - v)), frame: Math.max(0, Math.min(1, PLAIN - v)) });

export const PROGRESS = { x0: 0.04, x1: COLS - 0.04, y: -BAR / 2 - 0.02, r: 0.11 };

export function draw(ctx, g, palette, size) {
    // How many pops are left, beside the bar: a small square and the number.
    drawBar(ctx, palette, { ...PROGRESS, x1: COLS - 1.15 }, g.progress());
    ctx.fillStyle = palette.frame;
    ctx.beginPath();
    ctx.roundRect(COLS - 0.96, PROGRESS.y - 0.13, 0.26, 0.26, 0.06);
    ctx.fill();
    ctx.save();
    // Type is set in pixels: a browser may round a font smaller than that.
    ctx.translate(COLS - 0.6, PROGRESS.y);
    ctx.scale(1 / size, 1 / size);
    ctx.font = `700 ${0.36 * size}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.text;
    ctx.fillText(popsLeft(g.squares), 0, size * 0.02);
    ctx.restore();

    // The squares still to pop. A popped one swells, fades and is gone.
    const box = (i, half) => { ctx.beginPath(); ctx.roundRect(i % COLS + 0.5 - half, Math.floor(i / COLS) + 0.5 - half, half * 2, half * 2, 0.15); };
    g.squares.forEach((square, i) => {
        if (square < 0) return;
        const { plate, frame } = layersOf(g.shown[i]);
        ctx.fillStyle = palette.plate;
        ctx.globalAlpha = plate;
        if (plate) { box(i, 0.46 + (1 - plate) * 0.14); ctx.fill(); }
        ctx.strokeStyle = palette.frame;
        ctx.lineWidth = 0.07;
        ctx.globalAlpha = frame;
        if (frame) { box(i, 0.425 + (1 - frame) * 0.17); ctx.stroke(); }
    });
    ctx.globalAlpha = 1;

    // Tiles above the board stay hidden until they fall into it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.1, 0, COLS + 0.2, ROWS + 0.1);
    ctx.clip();
    const clearing = new Set(g.clearing);
    g.tiles.forEach((_, i) => {
        const { x, y, k, squash, turn } = tileLook(g, i, clearing);
        if (k <= 0.01) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn);
        ctx.scale(k * (1 + squash), k * (1 - squash));
        ctx.fillStyle = colorOf(palette, g.board[i]);
        shape(ctx, g.board[i], 0.33);
        ctx.restore();
    });
    ctx.restore();

    for (const [i, width] of [[g.cursor, 0.04], [g.picked, 0.07]]) {
        if (i < 0) continue;
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.roundRect(i % COLS + 0.06, Math.floor(i / COLS) + 0.06, 0.88, 0.88, 0.16);
        ctx.stroke();
    }
    ctx.fillStyle = palette.bright;
    for (const s of g.sparks) {
        if (s.t < 0) continue;
        const { x, y } = sparkAt(s);
        ctx.beginPath();
        ctx.arc(x, y, 0.09, 0, 7);
        ctx.fill();
    }
}
