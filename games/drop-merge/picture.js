// A level as a small picture, one unit wide around 0: the circle to make, and how many.
import { colorOf } from '../../shared/puzzle/palette.js';
import { goalFor, BIGGEST } from './rules.js';

export function picture(ctx, palette, week, n, done) {
    const { kind, need } = goalFor(week, n);
    ctx.fillStyle = colorOf(palette, kind);
    ctx.beginPath();
    ctx.arc(0, 0, 0.32 + 0.18 * kind / BIGGEST, 0, 7);
    ctx.fill();
    if (need < 2) return;
    ctx.fillStyle = palette.ground;
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.scale(0.01, 0.01);
    ctx.fillText(need, 0, 3);
}
