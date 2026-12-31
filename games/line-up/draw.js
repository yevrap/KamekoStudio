import { COLS, ROWS, FULL, PLAIN, popsLeft } from './rules.js';
import { BLOOM } from './gameplay.js';
import { star } from '../../shared/puzzle/sky.js';
import { BAR, drawGoal } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';

// The outline of each shape, within one unit of its middle. The first is a circle. VR uses it too.
export const OUTLINES = [
    null,
    [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]],
    [[0, -0.95], [1, 0.78], [-1, 0.78]],
    [[0, -1.12], [0.86, 0], [0, 1.12], [-0.86, 0]],
    [[-0.52, -0.9], [0.52, -0.9], [1.04, 0], [0.52, 0.9], [-0.52, 0.9], [-1.04, 0]]
];
export function shape(ctx, kind, r) {
    ctx.beginPath();
    if (OUTLINES[kind]) OUTLINES[kind].forEach(([x, y]) => ctx.lineTo(x * r, y * r));
    else ctx.arc(0, 0, r * 0.92, 0, 7);
    ctx.closePath();
    ctx.fill();
}

// Where and how big a tile is right now, for the flat page and for VR.
export function tileLook(g, i, clearing) {
    const t = g.tiles[i];
    let k = g.phase !== 'done' ? 1 : g.bloom.some(p => p.from === i) ? 0 : Math.max(0, 1 - g.clock / 0.6);
    if (clearing.has(i)) { const p = Math.min(1, g.clock / g.clearFor()); k *= p < 0.3 ? 1 + p * 0.6 : (1 - p) * 1.6; }
    const squash = t.land ? Math.sin(t.land / 0.18 * Math.PI) * 0.12 : 0;
    const hinted = g.tip && (i === g.tip.a || i === g.tip.b);
    return {
        x: i % COLS + 0.5 + t.dx, y: Math.floor(i / COLS) + 0.5 + t.dy + squash * 0.4,
        k: k * (i === g.picked ? 1.12 : 1), squash, turn: hinted ? Math.sin(g.clock * 7) * 0.1 : g.waving(i)
    };
}
// A finished level: the shapes fly together into a bloom that turns ever slower. VR uses it too.
// Gives { x, y, k, turn, kind } for each, k in tiles, and how far the star in the middle has grown.
export function bloomLook(g) {
    if (g.phase !== 'done') return { shapes: [], star: 0 };
    const rest = 1 - Math.min(1, g.clock / BLOOM), petals = g.bloom.filter(p => !p.ring).length;
    // It ends one petal further, so it comes to rest upright.
    const turned = 2 * Math.PI / petals * (1 - rest ** 3);
    const shapes = g.bloom.map((p, n) => {
        const late = Math.max(0, Math.min(1, (g.clock - 0.1 - p.ring * 0.14 - n * 0.008) / 0.9)), t = late * late * (3 - 2 * late);
        const a = p.a + turned, r = p.r * (1 + Math.sin(g.clock * 2 - p.ring * 0.9) * 0.05 * rest);
        const x = COLS / 2 + Math.sin(a) * r, y = ROWS / 2 - Math.cos(a) * r, own = p.from >= 0;
        const x0 = own ? p.from % COLS + 0.5 : COLS / 2, y0 = own ? Math.floor(p.from / COLS) + 0.5 : ROWS / 2;
        return { x: x0 + (x - x0) * t, y: y0 + (y - y0) * t, k: own ? 0.33 + (p.size - 0.33) * t : p.size * t, turn: a * t, kind: p.kind };
    });
    const s = Math.max(0, Math.min(1, (g.clock - 0.6) / 0.6)) - 1;
    return { shapes, star: s > -1 ? 1 + 2.7 * s ** 3 + 1.7 * s ** 2 : 0 };
}
export const STAR = 0.72;
export function sparkAt(s) {
    const ax = s.from % COLS + 0.5, ay = Math.floor(s.from / COLS) + 0.5, bx = s.to % COLS + 0.5, by = Math.floor(s.to / COLS) + 0.5;
    const t = s.t * s.t * (3 - 2 * s.t), arc = Math.sin(t * Math.PI);
    return { x: ax + (bx - ax) * t + arc * s.bend, y: ay + (by - ay) * t - arc * 0.7 };
}
// A flying shape and its tail, front first: { x, y, size, fade }.
export const flightOf = s => (s.t < 0 ? [] : [0, 1, 2, 3, 4].filter(k => !k || s.t > k * 0.05)
    .map(k => ({ ...sparkAt({ ...s, t: s.t - k * 0.05 }), size: 0.2 - k * 0.03, fade: 1 - k * 0.2 })));
// The squares something is flying to: { i, kind }.
export const awaited = g => [...new Map(g.sparks.filter(s => s.t > 0).map(s => [s.to, s])).values()].map(s => ({ i: s.to, kind: s.kind }));

// The two layers of a square, from 1 (there) to 0 (popped): the plate, and a double one's frame.
// VR uses it too.
export const layersOf = v => ({ plate: Math.max(0, Math.min(1, FULL - v)), frame: Math.max(0, Math.min(1, PLAIN - v)) });

export const PROGRESS = { x0: 0.04, x1: COLS - 0.04, y: -BAR / 2 - 0.02, r: 0.11 };

function square(ctx, palette) {
    ctx.fillStyle = palette.frame;
    ctx.beginPath();
    ctx.roundRect(-0.37, -0.37, 0.74, 0.74, 0.16);
    ctx.fill();
}

export function draw(ctx, g, palette, size) {
    // Nothing left to count once the level is done.
    ctx.globalAlpha = g.phase === 'done' ? Math.max(0, 1 - g.clock) : 1;
    drawGoal(ctx, palette, PROGRESS, g.progress(), 0.36, size, { left: popsLeft(g.squares), wide: 0.75, picture: square });
    ctx.globalAlpha = 1;

    // The squares still to pop. A popped one swells, fades and is gone.
    const box = (i, half) => { ctx.beginPath(); ctx.roundRect(i % COLS + 0.5 - half, Math.floor(i / COLS) + 0.5 - half, half * 2, half * 2, 0.15); };
    g.squares.forEach((pops, i) => {
        if (pops < 0) return;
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

    const bloom = bloomLook(g);
    for (const { x, y, k, turn, kind } of bloom.shapes) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn);
        ctx.fillStyle = colorOf(palette, kind);
        shape(ctx, kind, k);
        ctx.restore();
    }
    ctx.fillStyle = palette.star;
    if (bloom.star) star(ctx, COLS / 2, ROWS / 2, STAR * bloom.star);

    for (const [i, width] of [[g.cursor, 0.04], [g.picked, 0.07]]) {
        if (i < 0) continue;
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.roundRect(i % COLS + 0.06, Math.floor(i / COLS) + 0.06, 0.88, 0.88, 0.16);
        ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (const b of g.beams) {
        ctx.globalAlpha = Math.min(1, b.left * 1.6) * 0.85;
        for (const [color, width] of [[colorOf(palette, b.kind), 0.26], [palette.bright, 0.09]]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width * (0.35 + b.left * 0.65);
            ctx.beginPath();
            ctx.moveTo(b.x0, b.y0);
            ctx.lineTo(b.x1, b.y1);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
    // A shape with no square under it flies to the nearest one, which waits for it with a ring.
    ctx.lineWidth = 0.08;
    for (const { i, kind } of awaited(g)) {
        ctx.strokeStyle = colorOf(palette, kind);
        box(i, 0.46);
        ctx.stroke();
    }
    for (const s of g.sparks) for (const { x, y, size, fade } of flightOf(s).reverse()) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = fade;
        if (fade === 1) { ctx.fillStyle = palette.bright; shape(ctx, s.kind, size * 1.3); }
        ctx.fillStyle = colorOf(palette, s.kind);
        shape(ctx, s.kind, size);
        ctx.restore();
    }
}
