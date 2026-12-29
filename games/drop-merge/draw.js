import { JAR, RADII, BIGGEST } from './rules.js';
import { HEADROOM } from './gameplay.js';
import { drawGoal } from '../../shared/puzzle/bar.js';
import { colorOf } from '../../shared/puzzle/palette.js';

// Size, color and the mark in the middle all say which piece it is.
export function mark(ctx, level, r) {
    const m = r * 0.36;
    ctx.beginPath();
    if (level < 2) ctx.arc(0, 0, level ? m : m * 0.6, 0, 7);
    else if (level < BIGGEST) {
        for (let i = 0; i <= level; i++) {
            const a = i * 2 * Math.PI / (level + 1) - Math.PI / 2;
            ctx.lineTo(Math.cos(a) * m, Math.sin(a) * m);
        }
    }
    ctx.closePath();
    if (level) ctx.stroke(); else ctx.fill();
}
function piece(ctx, palette, level, x, y, r, turn = 0, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = colorOf(palette, level);
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0, 7);
    ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = palette.mark;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    mark(ctx, level, r);
    ctx.restore();
}
// The circle to make, drawn at the size the marks are made for.
function goalPiece(ctx, palette, level) {
    ctx.scale(1 / 40, 1 / 40);
    piece(ctx, palette, level, 0, 0, 23);
}
export const pulse = p => (p.level === BIGGEST ? 1 + Math.sin(p.fuse * 22) * 0.04 : 1);

export const PROGRESS = { x0: 0, x1: JAR.w, y: 12 - HEADROOM, r: 5 };

export function draw(ctx, g, palette, size) {
    drawGoal(ctx, palette, PROGRESS, g.progress(), 20, size, { left: g.goalLeft(), wide: 1.1, picture: () => goalPiece(ctx, palette, g.goal.kind) });
    ctx.fillStyle = palette.board;
    ctx.strokeStyle = palette.wall;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(-5, JAR.h - 14);
    ctx.arcTo(-5, JAR.h + 5, 14, JAR.h + 5, 19);
    ctx.lineTo(JAR.w - 14, JAR.h + 5);
    ctx.arcTo(JAR.w + 5, JAR.h + 5, JAR.w + 5, JAR.h - 14, 19);
    ctx.lineTo(JAR.w + 5, -5);
    ctx.fill();
    ctx.stroke();

    if (!g.leaving.length) {
        const { x, y, ready } = g.inHand();
        ctx.strokeStyle = palette.wall;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 10]);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, JAR.h);
        ctx.stroke();
        ctx.setLineDash([]);
        piece(ctx, palette, g.held, x, y, RADII[g.held] * (0.5 + ready * 0.5), 0, 0.3 + ready * 0.7);
    }
    // What comes next, on the side the piece in hand isn't.
    const left = g.aim > JAR.w * 0.6;
    g.queue.forEach((level, i) => piece(ctx, palette, level, left ? 14 + i * 32 : JAR.w - 14 - i * 32, 42 - HEADROOM, 13, 0, i ? 0.55 : 0.95));

    for (const p of g.jar.pieces) piece(ctx, palette, p.level, p.x, p.y - g.lifted(p), p.r * pulse(p), p.level === BIGGEST ? 0 : p.turn);
    for (const p of g.leaving) piece(ctx, palette, p.level, p.x, p.y, p.r, p.turn);
}
