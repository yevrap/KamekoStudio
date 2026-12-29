import { COLS, ROWS, FULL } from './rules.js';
import { CLEAR, BAR } from './gameplay.js';
import { mix, colorOf } from '../../shared/puzzle/palette.js';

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

// The bar over the board: its ends, its middle and half its height. VR uses it too.
export const PROGRESS = { x0: 0.04, x1: COLS - 0.04, y: -BAR / 2 - 0.02, r: 0.11 };

export function draw(ctx, g, palette) {
    const { x0, x1, y, r } = PROGRESS, got = g.progress();
    for (const [end, color] of [[x1, palette.board], [x0 + (x1 - x0) * got, palette.tones[3]]]) {
        if (end <= x0 + 0.001) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x0, y - r, Math.max(r * 2, end - x0), r * 2, r);
        ctx.fill();
    }

    // Only the squares to light are drawn. They fill in with light as they are matched.
    g.squares.forEach((square, i) => {
        if (square < 0) return;
        ctx.fillStyle = mix(palette.square, palette.lit, g.glow[i] / FULL);
        ctx.beginPath();
        ctx.roundRect(i % COLS + 0.04, Math.floor(i / COLS) + 0.04, 0.92, 0.92, 0.15);
        ctx.fill();
    });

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
