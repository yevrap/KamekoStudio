// A level as a small picture, one unit wide around 0: the shape of its squares.
import { COLS, ROWS, newSquares } from './rules.js';

export function picture(ctx, palette, week, n, done) {
    const k = 1 / ROWS;
    ctx.fillStyle = done ? palette.tones[n % 6] : `rgb(${palette.lit})`;
    // One path, so no seams show between the squares.
    ctx.beginPath();
    newSquares(week, n).forEach((square, i) => {
        if (square === 0) ctx.rect((i % COLS - COLS / 2) * k, (Math.floor(i / COLS) - ROWS / 2) * k, k * 1.02, k * 1.02);
    });
    ctx.fill();
}
