import { COLS, ROWS, at, turned, widthOf, heightOf, place, fullRows } from './rules.js';
import { SMALL, toneOf } from './gameplay.js';
import { BAR, drawBar } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';

const GAP = 0.045;

// One flat, solid shape: its blocks run together, and a thin gap shows where it ends.
function blocks(ctx, list, color, edge) {
    const has = new Set(list.map(([x, y]) => `${x},${y}`));
    ctx.beginPath();
    for (const [x, y] of list) {
        const near = (dx, dy) => has.has(`${x + dx},${y + dy}`);
        // Joined sides reach a little over, so no seam shows between them.
        const l = x + (near(-1, 0) ? -0.01 : GAP), r = x + 1 - (near(1, 0) ? -0.01 : GAP);
        const t = y + (near(0, -1) ? -0.01 : GAP), b = y + 1 - (near(0, 1) ? -0.01 : GAP);
        const round = (a, c) => (near(a, 0) || near(0, c) ? 0 : 0.12);
        ctx.roundRect(l, t, r - l, b - t, [round(-1, -1), round(1, -1), round(1, 1), round(-1, 1)]);
    }
    if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = 0.16;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
}
function shape(ctx, cells, x, y, size, color, { alpha = 1, turn = 0, edge = null } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    ctx.translate(-widthOf(cells) / 2, -heightOf(cells) / 2);
    blocks(ctx, cells, color, edge);
    ctx.restore();
}

export const PROGRESS = { x0: 0, x1: COLS, y: -BAR / 2 - 0.08, r: 0.12 };

export function draw(ctx, g, palette) {
    drawBar(ctx, palette, PROGRESS, g.progress());
    ctx.fillStyle = palette.board;
    ctx.beginPath();
    ctx.roundRect(-0.07, -0.07, COLS + 0.14, ROWS + 0.14, 0.2);
    ctx.fill();

    const hand = g.inHand(), target = hand?.target;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.07, -0.07, COLS + 0.14, ROWS + 0.14);
    ctx.clip();
    if (target) {
        // Rows this would fill light up before you let go.
        ctx.fillStyle = palette.row;
        for (const r of fullRows(place(g.board, target.cells, target.col, target.row, 0, 0))) ctx.fillRect(0, r, COLS, 1);
    }
    const pieces = new Map();
    g.board.forEach((block, i) => {
        if (!block) return;
        const c = i % COLS, r = Math.floor(i / COLS);
        if (g.clearing.includes(r)) {
            const k = g.goingAt(c);
            if (k) shape(ctx, [[0, 0]], c + 0.5, r + 0.5, k, k < 1 ? palette.bright : colorOf(palette, block.color));
            return;
        }
        if (!pieces.has(block.id)) pieces.set(block.id, { tone: block.color, fall: g.offset[at(c, r)], list: [] });
        pieces.get(block.id).list.push([c, r]);
    });
    for (const [id, p] of pieces) {
        ctx.save();
        if (g.phase === 'set' && g.justSet?.id === id) {
            const k = g.bounce();
            ctx.translate(g.justSet.x, g.justSet.y); ctx.scale(k, k); ctx.translate(-g.justSet.x, -g.justSet.y);
        }
        ctx.translate(0, p.fall);
        blocks(ctx, p.list, colorOf(palette, p.tone));
        ctx.restore();
    }
    ctx.restore();

    g.tray.forEach((t, n) => {
        if (!t || (g.drag?.moved && g.drag.slot === n)) return;
        const { x, y, turn, alpha } = g.waitingLook(n);
        shape(ctx, turned(t.shape, t.turns), x, y, SMALL, colorOf(palette, toneOf(t.shape)), { alpha, turn });
        if (g.keys?.slot === n) {
            const home = g.slot(n);
            ctx.fillStyle = palette.bright;
            ctx.beginPath();
            ctx.arc(home.x, home.y + (g.wide ? 1.55 : 1.5), 0.08, 0, 7);
            ctx.fill();
        }
    });
    // Solid with a white edge means it will go here.
    if (hand) shape(ctx, hand.cells, hand.x, hand.y, hand.size, colorOf(palette, hand.tone), { alpha: target ? 1 : 0.65, edge: target ? palette.bright : null });
}
