import { COLS, ROWS, turned, widthOf, heightOf, toneOf } from './rules.js';
import { SMALL, DIAL, DOT } from './gameplay.js';
import { faces, EYE } from './faces.js';
import { BAR, drawGoal } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';

const GAP = 0.045;

// One flat, solid shape: its blocks run together, and a thin gap shows where it ends.
export function blocks(ctx, list, color, edge) {
    const has = new Set(list.map(([x, y]) => `${x},${y}`)), far = 1 - GAP;
    ctx.beginPath();
    for (const [x, y] of list) {
        const near = (dx, dy) => has.has(`${x + dx},${y + dy}`), round = (a, c) => (near(a, 0) || near(0, c) ? 0 : 0.12);
        ctx.roundRect(x + GAP, y + GAP, far - GAP, far - GAP, [round(-1, -1), round(1, -1), round(1, 1), round(-1, 1)]);
        // Bridges over the gap to the blocks it is joined to, reaching a little over so no seam shows.
        const right = near(1, 0), below = near(0, 1), over = GAP * 2 + 0.1;
        if (right) ctx.rect(x + far - 0.05, y + GAP, over, far - GAP);
        if (below) ctx.rect(x + GAP, y + far - 0.05, far - GAP, over);
        if (right && below && near(1, 1)) ctx.rect(x + far - 0.05, y + far - 0.05, over, over);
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

// The goal as a picture: a full row and a full column, or two rows to clear at once.
function goalPicture(ctx, palette, count) {
    ctx.fillStyle = palette.frame;
    if (count === 1) {
        for (let i = -2; i < 4; i++) {
            ctx.beginPath();
            if (i < 1) ctx.roundRect(-0.68, i * 0.33 + 0.1, 0.28, 0.28, 0.06);
            else ctx.roundRect(-0.68 + i * 0.33, 0.1, 0.28, 0.28, 0.06);
            ctx.fill();
        }
        return;
    }
    for (let r = 0; r < count; r++) for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.roundRect(-0.76 + c * 0.39, -0.38 + r * 0.4, 0.34, 0.35, 0.06);
        ctx.fill();
    }
}

// An arrow round a turntable, the way a tap turns it. VR uses it too.
export const TURN = (() => {
    const from = -2.3, to = -0.75, r = DIAL, ring = r => Array.from({ length: 17 }, (_, i) => { const a = from + (to - from) * i / 16; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const spoke = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    return [...ring(r + 0.05), spoke(r + 0.2, to), spoke(r, to + 0.26), spoke(r - 0.2, to), ...ring(r - 0.05).reverse()];
})();

/** Two eyes, and a smile for those that joined. Sizes are in blocks. */
export function drawFace(ctx, palette, { x, y, k = 1, turn = 0, look = [0, 0], open = 1, mood = 'awake', big = 1, alpha = 1 }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(k, k);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ctx.strokeStyle = palette.face;
    ctx.lineWidth = 0.055;
    ctx.lineCap = 'round';
    for (const side of [-EYE.apart, EYE.apart]) {
        ctx.beginPath();
        if (mood === 'happy') { ctx.arc(side, 0.03, 0.08, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
        else if (mood === 'asleep') { ctx.arc(side, -0.04, 0.08, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke(); }
        else {
            // The white with the pupil in it, both flat when it blinks.
            ctx.save();
            ctx.translate(side * big, -0.02);
            ctx.scale(big, big * (0.14 + 0.86 * open));
            ctx.fillStyle = palette.eye;
            ctx.arc(0, 0, EYE.r, 0, 7);
            ctx.fill();
            ctx.fillStyle = palette.pupil;
            ctx.beginPath();
            ctx.arc(look[0], look[1], EYE.pupil, 0, 7);
            ctx.fill();
            ctx.restore();
        }
    }
    if (mood === 'happy') { ctx.beginPath(); ctx.arc(0, 0.07, 0.085, 0.25, Math.PI - 0.25); ctx.stroke(); }
    ctx.restore();
}

export const PROGRESS = { x0: 0, x1: COLS, y: -BAR / 2 - 0.08, r: 0.12 };

export function draw(ctx, g, palette, size) {
    drawGoal(ctx, palette, PROGRESS, g.progress(), 0.42, size, { left: g.goalLeft(), wide: 1.5, picture: () => goalPicture(ctx, palette, g.goal.kind === 'pairs' ? 2 : 1) });
    ctx.fillStyle = palette.board;
    ctx.beginPath();
    ctx.roundRect(-0.07, -0.07, COLS + 0.14, ROWS + 0.14, 0.2);
    ctx.fill();

    const hand = g.inHand(), target = hand?.target;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.07, -0.07, COLS + 0.14, ROWS + 0.14);
    ctx.clip();
    const pieces = new Map();
    g.board.forEach((block, i) => {
        if (!block) return;
        const c = i % COLS, r = Math.floor(i / COLS);
        if (g.clearing.has(i)) {
            const k = g.goingAt(i);
            if (k) shape(ctx, [[0, 0]], c + 0.5, r + 0.5, k, k < 1 ? palette.bright : colorOf(palette, block.color));
            return;
        }
        if (!pieces.has(block.id)) pieces.set(block.id, { tone: block.color, fall: g.offset[i], list: [] });
        pieces.get(block.id).list.push([c, r]);
    });
    for (const [id, p] of pieces) {
        ctx.save();
        const big = g.swell(id);
        if (big) { ctx.translate(big.x, big.y); ctx.scale(big.k, big.k); ctx.translate(-big.x, -big.y); }
        ctx.translate(0, p.fall);
        blocks(ctx, p.list, colorOf(palette, p.tone));
        ctx.restore();
    }
    // Everything that would go lights up before you let go.
    ctx.fillStyle = palette.lit;
    for (const i of g.preview().cells) ctx.fillRect(i % COLS, Math.floor(i / COLS), 1, 1);
    ctx.restore();

    const looks = faces(g);
    for (const f of looks) if (f.slot === undefined && !f.hand) drawFace(ctx, palette, f);
    g.tray.forEach((t, n) => {
        const dial = g.dial(n);
        ctx.save();
        ctx.translate(dial.x, dial.y);
        ctx.fillStyle = palette.board;
        ctx.beginPath();
        ctx.arc(0, 0, DIAL, 0, 7);
        ctx.fill();
        ctx.fillStyle = palette.frame;
        ctx.save();
        ctx.rotate(dial.turn);
        ctx.beginPath();
        ctx.arc(0, -DOT.far, DOT.r, 0, 7);
        ctx.fill();
        ctx.restore();
        if (dial.arrow) {
            ctx.beginPath();
            for (const [a, b] of TURN) ctx.lineTo(a, b);
            ctx.fill();
        }
        ctx.restore();
        if (!t || (g.drag?.moved && g.drag.slot === n)) return;
        const { x, y, turn, alpha } = g.waitingLook(n);
        shape(ctx, turned(t.shape, t.turns), x, y, SMALL, colorOf(palette, toneOf(t.shape)), { alpha, turn });
        drawFace(ctx, palette, looks.find(f => f.slot === n));
        if (g.keys?.slot === n) {
            const home = g.slot(n);
            ctx.beginPath();
            ctx.arc(home.x, home.y, DIAL, 0, 7);
            ctx.strokeStyle = palette.bright;
            ctx.lineWidth = 0.06;
            ctx.stroke();
        }
    });
    // Solid with a white edge means it will go here.
    if (hand) shape(ctx, hand.cells, hand.x, hand.y, hand.size, colorOf(palette, hand.tone), { alpha: target ? 1 : 0.65, edge: target ? palette.bright : null });
    for (const f of looks) if (f.hand) drawFace(ctx, palette, f);
}
