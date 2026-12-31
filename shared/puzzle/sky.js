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

/** Where a week's star is, in boxes: x across its seven, y from 0 to 1. Each game has its own. */
export function starAt(g, week, n) {
    const random = dice(week, n + g.sky * 40);
    // Every other one is high, so the line always has a shape.
    const high = (n + week) % 2 ? 0.22 : 0.56;
    return { x: n % PER_WEEK + 0.36 + random() * 0.28, y: high + random() * 0.22, r: 0.2 + random() * 0.07 };
}

/** One constellation (weeks.js, starRows), seven boxes of `box` pixels wide and one high. next: also show those still to light. */
export function drawStars(ctx, g, palette, { week, from, lit }, box, next = false) {
    const at = Array.from({ length: PER_WEEK }, (_, n) => starAt(g, week, from + n));
    ctx.save();
    ctx.scale(box, box);
    ctx.strokeStyle = palette.star;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    at.slice(0, lit).forEach(({ x, y }) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.globalAlpha = 1;
    at.forEach(({ x, y, r }, n) => {
        ctx.fillStyle = n < lit ? palette.star : palette.wall;
        if (n < lit) return star(ctx, x, y, r * 1.25);
        if (!next) return;
        ctx.beginPath();
        ctx.arc(x, y, 0.075, 0, 7);
        ctx.fill();
        if (n > lit) return;
        // The one you are playing for.
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = 0.055;
        ctx.beginPath();
        ctx.arc(x, y, 0.2, 0, 7);
        ctx.stroke();
    });
    ctx.restore();
}

/** The stars you lit in this game, the newest `most`: for each, a function that gives its own chance numbers. */
export const lit = (g, most = 500) => Object.keys(g.weeks).map(Number).sort((a, b) => a - b)
    .flatMap(week => Array.from({ length: g.doneIn(week) }, (_, n) => dice(week, 1000 + n + g.sky * 40))).slice(-most);

/**
 * The sky behind the page: a little dust, and a star for each level. keepOut are boxes
 * { x, y, w, h } where a star would sit behind a board or words. A small screen shows
 * only the newest stars, so it stays calm; Your stars has them all.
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
