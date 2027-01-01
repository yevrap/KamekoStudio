// "How to play" in pictures: joining, and what the three rare circles do.
import { arrow } from '../../shared/how.js';
import { scene } from '../../shared/puzzle/scene.js';
import { piece } from './draw.js';

export function pictures(palette) {
    const ball = (ctx, level, x, y, r) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(r / 28, r / 28);               // so the marks keep their thickness
        piece(ctx, palette, level, 0, 0, 28);
        ctx.restore();
    };
    const ring = (ctx, x, y, r) => {
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 1, 0, 7);
        ctx.stroke();
    };
    const way = (ctx, tone, x, y0, y1) => {
        ctx.strokeStyle = tone;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.setLineDash([0.1, 6]);
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
        ctx.stroke();
        ctx.setLineDash([]);
    };
    // Bits flying off where a circle was.
    const burst = (ctx, level, x, y) => {
        ctx.fillStyle = palette.tones[level];
        for (let i = 0; i < 7; i++) {
            ctx.beginPath();
            ctx.arc(x + Math.cos(i * 0.9) * 9, y + Math.sin(i * 0.9) * 9, 2, 0, 7);
            ctx.fill();
        }
    };
    return [
        [scene(ctx => {
            way(ctx, palette.tones[2], 40, 34, 56);
            ball(ctx, 2, 40, 20, 15);
            ball(ctx, 2, 40, 74, 15);
            ball(ctx, 3, 122, 68, 21);
        }, arrow(68, 58, 92, 58)), 'Two of the same join'],
        [scene(ctx => {
            way(ctx, palette.star, 40, 32, 46);
            ball(ctx, 'wild', 40, 18, 13);
            ball(ctx, 4, 40, 69, 20);
            ball(ctx, 5, 122, 63, 26);
        }, arrow(68, 58, 90, 58)), 'Rainbow joins with anything'],
        [scene(ctx => {
            ctx.fillStyle = palette.star;
            ctx.globalAlpha = 0.2;
            ctx.beginPath();
            ctx.arc(40, 40, 35, 0, 7);
            ctx.fill();
            ctx.globalAlpha = 1;
            ball(ctx, 'pop', 40, 36, 12);
            for (const [level, x, y, r] of [[0, 14, 62, 9], [1, 38, 72, 12]]) { ball(ctx, level, x, y, r); ring(ctx, x, y, r); }
            ball(ctx, 4, 68, 72, 17);
            burst(ctx, 0, 108, 40);
            burst(ctx, 1, 116, 74);
            ball(ctx, 4, 142, 72, 17);
        }, arrow(76, 30, 96, 30)), 'Star pops small ones near it'],
        [scene(ctx => {
            ball(ctx, 'heavy', 38, 16, 12);
            way(ctx, palette.quiet, 38, 33, 90);
            for (const [level, x, y, r] of [[1, 34, 48, 12], [0, 42, 81, 9]]) { ball(ctx, level, x, y, r); ring(ctx, x, y, r); }
            ball(ctx, 3, 14, 78, 12);
            burst(ctx, 1, 122, 32);
            burst(ctx, 0, 128, 56);
            ball(ctx, 'heavy', 124, 82, 12);
            ball(ctx, 3, 98, 82, 12);
        }, arrow(66, 48, 92, 48)), 'Arrow sinks, pops small ones']
    ];
}
