// The night sky of the calm puzzles: every level you finish lights a star, and a week's
// seven make a constellation. Everything here is worked out from the week and the level's
// number, so a sky looks the same on every device. The page and VR draw from the same places.

import { PER_WEEK, dice } from './weeks.js';

/** A sharp star with four points, r from its middle to a tip. */
export function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, k = i % 2 ? r * 0.42 : r;
        ctx.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
    }
    ctx.closePath();
    ctx.fill();
}

/** Where a week's star is, in boxes: x across the seven, y from 0 to 1. Each game has its own. */
export function starAt(g, week, n) {
    const random = dice(week, n + g.sky * 40);
    // Every other one is high, so the line always has a shape.
    const high = (n + week) % 2 ? 0.22 : 0.56;
    return { x: n + 0.36 + random() * 0.28, y: high + random() * 0.22, r: 0.2 + random() * 0.07 };
}

/** A week's constellation, seven boxes of `box` pixels wide and one high; then how many more. */
export function drawWeek(ctx, g, palette, week, box) {
    const done = Math.min(PER_WEEK, g.doneIn(week)), more = g.doneIn(week) - PER_WEEK;
    const at = Array.from({ length: PER_WEEK }, (_, n) => starAt(g, week, n));
    ctx.save();
    ctx.scale(box, box);
    ctx.strokeStyle = palette.star;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    at.slice(0, done).forEach(({ x, y }) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.globalAlpha = 1;
    at.forEach(({ x, y, r }, n) => {
        ctx.fillStyle = n < done ? palette.star : palette.wall;
        if (n < done) return star(ctx, x, y, r * 1.25);
        ctx.beginPath();
        ctx.arc(x, y, 0.075, 0, 7);
        ctx.fill();
        if (n > done || week !== g.week) return;
        // The one you are playing for.
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = 0.055;
        ctx.beginPath();
        ctx.arc(x, y, 0.2, 0, 7);
        ctx.stroke();
    });
    ctx.restore();
    if (more <= 0) return;
    ctx.fillStyle = palette.text;
    ctx.font = `700 ${box * 0.42}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('+' + more, PER_WEEK * box + box * 0.12, box / 2);
}
export const weekWidth = (g, week, box) => box * (PER_WEEK + (g.doneIn(week) > PER_WEEK ? 1.1 : 0));

/** The stars you lit in this game, the newest `most`: for each, a function that gives its own chance numbers. */
export const lit = (g, most = 500) => Object.keys(g.weeks).map(Number).sort((a, b) => a - b)
    .flatMap(week => Array.from({ length: g.doneIn(week) }, (_, n) => dice(week, 1000 + n + g.sky * 40))).slice(-most);

/**
 * The sky behind the page: a little dust, and a star for each level. keepOut are boxes
 * { x, y, w, h } where a star would sit behind a board or words. A small screen shows
 * only the newest stars, so it stays calm; Your weeks has them all.
 */
export function drawSky(ctx, g, palette, w, h, keepOut) {
    ctx.clearRect(0, 0, w, h);
    const place = random => {
        let x, y;
        for (let tries = 0; tries < 60; tries++) {
            x = random() * w; y = random() * h;
            if (!keepOut.some(b => x > b.x - 5 && x < b.x + b.w + 5 && y > b.y - 5 && y < b.y + b.h + 5)) return { x, y };
        }
        return null;
    };
    ctx.fillStyle = palette.wall;
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 40; i++) {
        const at = place(dice(0, 5000 + i));
        if (at) ctx.fillRect(at.x, at.y, 1.3, 1.3);
    }
    ctx.globalAlpha = 0.9;
    const room = w * h - keepOut.reduce((sum, b) => sum + b.w * b.h, 0);
    for (const random of lit(g, Math.max(12, Math.floor(room / 800)))) {
        const size = 2.4 + random() * 2.2, tone = random(), at = place(random);
        ctx.fillStyle = tone < 0.6 ? palette.star : palette.bright;
        if (at) star(ctx, at.x, at.y, size);
    }
    ctx.globalAlpha = 1;
}
