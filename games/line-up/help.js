// "How to play" in pictures: matching, frames, a whole line, and shapes with no square under them.
import { arrow, hand } from '../../shared/how.js';
import { scene } from '../../shared/puzzle/scene.js';
import { shape } from './draw.js';

export function pictures(palette) {
    const box = (ctx, x, y, size, framed) => {
        ctx.fillStyle = palette.plate;
        ctx.beginPath();
        ctx.roundRect(x - size * 0.46, y - size * 0.46, size * 0.92, size * 0.92, size * 0.15);
        ctx.fill();
        if (!framed) return;
        ctx.strokeStyle = palette.frame;
        ctx.lineWidth = size * 0.09;
        ctx.beginPath();
        ctx.roundRect(x - size * 0.42, y - size * 0.42, size * 0.84, size * 0.84, size * 0.15);
        ctx.stroke();
    };
    const tile = (ctx, kind, x, y, size) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = palette.tones[kind];
        shape(ctx, kind, size * 0.33);
        ctx.restore();
    };
    // Rows of kinds from a corner; null is a square that is gone, with the shape in it gone too.
    const grid = (ctx, x, y, size, rows, bare = () => false) => rows.forEach((row, r) => row.forEach((kind, c) => {
        const at = [x + (c + 0.5) * size, y + (r + 0.5) * size, size];
        if (kind === null) return;
        if (!bare(c, r)) box(ctx, ...at);
        tile(ctx, kind, ...at);
    }));
    return [
        [scene(ctx => {
            grid(ctx, 4, 20, 20, [[2, 2, 3], [1, 3, 2]]);
            grid(ctx, 97, 20, 20, [[null, null, null], [1, 3, 3]]);
        }, arrow(71, 50, 71, 27) + hand(56, 57, 0.95) + arrow(80, 40, 94, 40)), 'Line up three: their squares pop'],
        [scene(ctx => {
            box(ctx, 28, 50, 36, true);
            box(ctx, 88, 50, 36);
            ctx.strokeStyle = palette.plate;
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(128, 38, 24, 24);
        }, arrow(50, 50, 64, 50) + arrow(109, 50, 122, 50)), 'A frame takes two pops'],
        [scene(ctx => {
            grid(ctx, 10, 8, 20, [[1, 0, 0, 0, 0, 2, 3]]);
            ctx.strokeStyle = palette.tones[0];
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            for (let c = 0; c < 7; c++) {
                const x = 20 + c * 20;
                for (let i = 0; i < 6; i++) {
                    ctx.fillStyle = palette.tones[[1, 0, 0, 0, 0, 2, 3][c]];
                    ctx.beginPath();
                    ctx.arc(x + Math.cos(i * 1.05) * 7, 78 + Math.sin(i * 1.05) * 7, 1.6, 0, 7);
                    ctx.fill();
                }
            }
        }, arrow(80, 38, 80, 60)), 'Four clear the whole line'],
        [scene(ctx => {
            grid(ctx, 8, 60, 24, [[4, 4, 4]], c => c === 2);
            box(ctx, 134, 34, 24);
        }, arrow(72, 58, 118, 34, 16)), 'No square under it? It flies to one']
    ];
}
