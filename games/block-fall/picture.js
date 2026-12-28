// A level as a small picture, one unit wide around 0: rows to clear, and how many.
import { colorOf } from '../../shared/puzzle/palette.js';
import { goalFor } from './rules.js';

export function picture(ctx, palette, week, n, done) {
    const { kind, need } = goalFor(week, n), pairs = kind === 'pairs';
    ctx.fillStyle = colorOf(palette, pairs ? 1 : [0, 3, 2, 4][n % 4]);
    ctx.beginPath();
    if (pairs) for (const y of [-0.46, 0.06]) ctx.roundRect(-0.5, y, 1, 0.4, 0.1);
    else ctx.roundRect(-0.5, -0.36, 1, 0.72, 0.14);
    ctx.fill();
    ctx.fillStyle = palette.ground;
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.scale(0.01, 0.01);
    if (pairs) { ctx.lineWidth = 16; ctx.lineJoin = 'round'; ctx.strokeStyle = palette.tones[1]; ctx.strokeText(need, 0, 3); }
    ctx.fillText(need, 0, 3);
}
