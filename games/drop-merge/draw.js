import { JAR, BIGGEST, POP_REACH, isRare, lowest, partsOf } from './rules.js';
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
// The rare ones look like what they do: every color, a weight with an arrow down, a burst.
const RARE_TONES = { wild: 'bright', heavy: 'quiet', pop: 'star' };
export const toneOf = kind => RARE_TONES[kind] ?? kind;
const rare = {
    wild(ctx, palette, r) {
        for (let i = 0; i < 6; i++) {
            ctx.fillStyle = palette.tones[[0, 4, 1, 5, 2, 3][i]];
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r - 0.8, i * Math.PI / 3, (i + 1) * Math.PI / 3 + 0.02);
            ctx.fill();
        }
        ctx.fillStyle = palette.bright;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, 7);
        ctx.fill();
    },
    heavy(ctx, palette, r) {
        ctx.fillStyle = palette.quiet;
        ctx.beginPath();
        ctx.arc(0, 0, r - 0.8, 0, 7);
        ctx.fill();
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = r * 0.15;
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.beginPath();
        for (const y of [-0.34, 0.06]) { ctx.moveTo(-r * 0.36, y * r); ctx.lineTo(0, (y + 0.34) * r); ctx.lineTo(r * 0.36, y * r); }
        ctx.stroke();
    },
    pop(ctx, palette, r) {
        ctx.fillStyle = palette.star;
        ctx.beginPath();
        for (let i = 0; i < 20; i++) {
            const a = i * Math.PI / 10, far = i % 2 ? r * 0.72 : r + 1;
            ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
        }
        ctx.fill();
        ctx.fillStyle = palette.mark;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, 7);
        ctx.fill();
    }
};
export function piece(ctx, palette, level, x, y, r, turn = 0, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(level === 'heavy' ? 0 : turn);
    if (isRare(level)) { rare[level](ctx, palette, r); ctx.restore(); return; }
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

// The way down in the circle's own color, running towards where it lands: a faint copy of it
// there, and a ring around each one it would join or pop.
function aim(ctx, g, palette) {
    const { x, y, r, ready } = g.target();
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = colorOf(palette, toneOf(g.held));
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.75 * ready;
    if (y - r > 4) {
        ctx.setLineDash([0.1, 13]);
        ctx.lineDashOffset = -g.flow;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, y - r - 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r - 1.5, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 0.16 * ready;
    ctx.fill();
    if (g.held === 'pop') {
        // How far it reaches: the small ones this touches go.
        ctx.beginPath();
        ctx.arc(x, y, r + POP_REACH, 0, 7);
        ctx.fill();
    }
    ctx.restore();
}
function matched(ctx, g, palette) {
    const { ready, hits } = g.target();
    ctx.save();
    ctx.strokeStyle = palette.bright;
    ctx.lineWidth = 4;
    for (const [list, alpha] of [[hits, ready], [g.doomed(), 1]]) for (const p of list) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * g.beat() + 1, 0, 7);
        ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette.star;
    for (const b of g.beams) {
        ctx.globalAlpha = b.left;
        ctx.lineWidth = 7 * b.left;
        ctx.beginPath();
        ctx.moveTo(b.x0, b.y0);
        ctx.lineTo(b.x1, b.y1);
        ctx.stroke();
    }
    ctx.restore();
}

export function draw(ctx, g, palette, size) {
    drawGoal(ctx, palette, PROGRESS, g.progress(), 20, size, { left: g.goalLeft(), wide: 1.1, picture: () => goalPiece(ctx, palette, g.goal.kind) });
    ctx.fillStyle = palette.board;
    ctx.strokeStyle = palette.wall;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    // The floor, whatever its shape, with rounded corners.
    for (let x = -5; x <= JAR.w + 5; x += x < 14 || x >= JAR.w - 14 ? 1 : 6) {
        const side = Math.max(0, 14 - x, x - JAR.w + 14);
        const corner = JAR.h - 14 + Math.sqrt(19 * 19 - side * side);
        ctx.lineTo(x, Math.min(corner, lowest(g.jar, x) + 5));
    }
    ctx.lineTo(JAR.w + 5, -5);
    ctx.fill();
    ctx.stroke();
    const { circles, bars } = partsOf(g.jar);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-5, 0, JAR.w + 10, JAR.h);                 // the half of a bump that is in the wall stays there
    ctx.clip();
    ctx.fillStyle = palette.wall;
    for (const c of circles) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, 7);
        ctx.fill();
    }
    for (const b of bars) {
        ctx.lineWidth = b.r * 2;
        ctx.beginPath();
        ctx.moveTo(b.x0, b.y0);
        ctx.lineTo(b.x1, b.y1);
        ctx.stroke();
    }
    ctx.restore();

    if (!g.leaving.length) {
        const { x, y, r } = g.inHand();
        aim(ctx, g, palette);
        piece(ctx, palette, g.held, x, y, r);
    }
    // What comes next, on the side the piece in hand isn't.
    for (const { level, x, y, r, seen } of g.waiting()) piece(ctx, palette, level, x, y, r, 0, seen);

    for (const p of g.jar.pieces) piece(ctx, palette, p.level, p.x, p.y - g.lifted(p), p.r * pulse(p), p.level === BIGGEST ? 0 : p.turn, g.clear(p));
    if (!g.leaving.length) matched(ctx, g, palette);
    for (const p of g.leaving) piece(ctx, palette, p.level, p.x, p.y, p.r, p.turn);
}
