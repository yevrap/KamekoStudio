// "How to play" in pictures: placing, turning, filling rows and columns, and joining colors.
import { arrow, hand } from '../../shared/how.js';
import { scene } from '../../shared/puzzle/scene.js';
import { blocks, drawFace } from './draw.js';

export function pictures(palette) {
    const put = (ctx, x, y, size, cells, tone, edge) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size, size);
        blocks(ctx, cells, typeof tone === 'number' ? palette.tones[tone] : palette[tone], edge);
        ctx.restore();
    };
    const board = (ctx, x, y, size, cols, rows) => {
        ctx.fillStyle = palette.board;
        ctx.beginPath();
        ctx.roundRect(x - 2, y - 2, cols * size + 4, rows * size + 4, 4);
        ctx.fill();
    };
    const L = [[0, 0], [0, 1], [1, 1]], bits = (ctx, x, y, cols) => {
        ctx.fillStyle = palette.bright;
        for (let c = 0; c < cols; c++) { ctx.beginPath(); ctx.roundRect(x + c * 15 + 5, y + 5, 5, 5, 1); ctx.fill(); }
    };
    return [
        [scene(ctx => {
            board(ctx, 74, 12, 15, 5, 5);
            put(ctx, 74, 12, 15, [[0, 2], [1, 2], [0, 3], [0, 4]], 3);
            put(ctx, 74, 12, 15, [[4, 3], [3, 4], [4, 4]], 4);
            put(ctx, 74, 12, 15, [[1, 3], [1, 4], [2, 4]], 0, palette.bright);
            put(ctx, 14, 20, 15, L, 0);
        }, arrow(48, 48, 86, 68, -8) + hand(26, 50, 0.95)), 'Drag it into any gap'],
        [scene(ctx => {
            put(ctx, 18, 26, 19, L, 1);
            put(ctx, 104, 26, 19, [[0, 0], [1, 0], [0, 1]], 1);
        }, hand(42, 56, 0.95) + arrow(68, 44, 94, 44, 12)), 'Tap to turn it'],
        [scene(ctx => {
            for (const x of [6, 94]) board(ctx, x, 22, 15, 4, 4);
            put(ctx, 6, 22, 15, [[0, 0], [0, 1]], 2);
            put(ctx, 6, 22, 15, [[0, 2], [0, 3], [1, 3]], 0);
            put(ctx, 6, 22, 15, [[2, 3], [3, 3], [3, 2]], 4);
            put(ctx, 94, 22, 15, [[3, 2]], 4);
            bits(ctx, 94, 67, 4);
            for (const y of [22, 37, 52]) bits(ctx, 94, y, 1);
        }, arrow(71, 52, 88, 52)), 'Fill a row or a column'],
        [scene(ctx => {
            const face = (x, y, mood) => drawFace(ctx, palette, { x, y, k: 17, mood });
            for (const x of [6, 94]) board(ctx, x, 20, 15, 4, 4);
            put(ctx, 6, 20, 15, [[0, 1], [0, 2], [1, 2], [1, 1], [2, 2], [2, 1], [3, 1], [2, 3]], 2);
            put(ctx, 6, 20, 15, [[0, 3], [1, 3]], 4);
            put(ctx, 6, 20, 15, [[3, 2], [3, 3]], 0);
            face(29, 58, 'happy');
            put(ctx, 94, 20, 15, [[0, 3], [1, 3]], 4);
            put(ctx, 94, 20, 15, [[3, 3]], 0);
            ctx.fillStyle = palette.tones[2];
            for (const [x, y] of [[0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [2, 3]]) { ctx.beginPath(); ctx.roundRect(94 + x * 15 + 5, 20 + y * 15 + 5, 5, 5, 1); ctx.fill(); }
        }, arrow(71, 52, 88, 52)), 'Same colors clear together']
    ];
}
