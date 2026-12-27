// ─── Art — the stall, its pegs and prize trays, and the pictures of the goods ─

import { BW, BH, ORB_R, PEG_R, WALL, BUCKET_TOP, DIVIDERS, BUCKET_MULTS, PEG_COLORS } from './constants.js';

const LINE = '#3a1030';

function outlined(ctx, fill, width) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
}

function disc(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
}

// Everything on the stall that never moves. Painted once per size.
export function paintStall(ctx) {
    const back = ctx.createLinearGradient(0, 0, 0, BH);
    back.addColorStop(0, '#2b1a59');
    back.addColorStop(1, '#180f38');
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, BW, BH);

    // boards of the back wall
    ctx.fillStyle = 'rgba(90, 63, 168, 0.16)';
    for (let x = WALL + 47; x < BW - WALL; x += 47) ctx.fillRect(x, 0, 2, BUCKET_TOP);

    // wooden posts
    ctx.fillStyle = '#ffb074';
    ctx.fillRect(0, 0, WALL, BH);
    ctx.fillRect(BW - WALL, 0, WALL, BH);
    ctx.fillStyle = '#d97f55';
    ctx.fillRect(WALL - 5, 0, 5, BH);
    ctx.fillRect(BW - 5, 0, 5, BH);
    ctx.fillStyle = LINE;
    ctx.fillRect(WALL - 1, 0, 2, BH);
    ctx.fillRect(BW - WALL - 1, 0, 2, BH);

    // striped awning
    const stripes = 10, w = BW / stripes;
    for (let i = 0; i < stripes; i++) {
        ctx.beginPath();
        ctx.moveTo(i * w, -4);
        ctx.lineTo(i * w, 12);
        ctx.arc((i + 0.5) * w, 12, w / 2, Math.PI, 0, true);
        ctx.lineTo((i + 1) * w, -4);
        outlined(ctx, i % 2 ? '#ffe3b8' : '#ff5570', 2.5);
    }
}

const TRAYS = { 1: ['#5b3fa8', '#7a5cd0', '#fff6e6'], 2: ['#2a9d9a', '#45c4b8', '#fff6e6'], 5: ['#ffd166', '#ffe9a8', LINE] };

// The five trays an orb can land in. `glow` is how lit each one still is, 1 to 0.
export function drawTrays(ctx, bonus, glow) {
    const edges = [WALL, ...DIVIDERS, BW - WALL];
    ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
        const [fill, lit, ink] = TRAYS[BUCKET_MULTS[i]];
        const x = edges[i], w = edges[i + 1] - x, g = glow[i];
        const top = BH - 62 + g * 5;
        ctx.beginPath();
        ctx.roundRect(x + 5, top, w - 10, 70, [10, 10, 0, 0]);
        outlined(ctx, g > 0 ? lit : fill, 2.5);
        if (g > 0) {
            ctx.globalAlpha = g * 0.35;
            ctx.fillStyle = lit;
            ctx.beginPath();
            ctx.moveTo(x + 5, top); ctx.lineTo(x + w - 5, top);
            ctx.lineTo(x + w - 14, BUCKET_TOP); ctx.lineTo(x + 14, BUCKET_TOP);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.font = '800 24px system-ui, sans-serif';
        ctx.fillStyle = ink;
        ctx.fillText('×' + (BUCKET_MULTS[i] + bonus), x + w / 2, top + 38);
    }
    for (const x of DIVIDERS) {
        ctx.beginPath();
        ctx.roundRect(x - 3, BUCKET_TOP, 6, BH - BUCKET_TOP + 6, 3);
        outlined(ctx, '#ffb074', 1.5);
    }
}

// Each kind of peg has its own sign as well as its own color.
const PEG_SIGNS = {
    blue() {},
    gold(ctx) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.2 : 5;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.fill();
    },
    mult(ctx) { ctx.fillRect(-4.5, -1.3, 9, 2.6); ctx.fillRect(-1.3, -4.5, 2.6, 9); },
    coin(ctx) { ctx.fillRect(-2.3, -2.3, 4.6, 4.6); }
};

export function drawPeg(ctx, p, spent) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.flash > 0) {
        ctx.globalAlpha = p.flash * 0.45;
        ctx.fillStyle = PEG_COLORS[p.type];
        disc(ctx, 0, 0, PEG_R + 3 + (1 - p.flash) * 12);
        ctx.fill();
    }
    ctx.globalAlpha = spent ? 0.32 : 1;
    const pop = 1 + p.flash * 0.25;
    ctx.scale(pop, pop);
    disc(ctx, 0, 0, PEG_R);
    outlined(ctx, PEG_COLORS[p.type], 2);
    ctx.fillStyle = LINE;
    PEG_SIGNS[p.type](ctx);
    ctx.restore();
}

export function drawOrb(ctx, x, y) {
    disc(ctx, x, y, ORB_R);
    outlined(ctx, '#ff5570', 2);
    ctx.fillStyle = '#9c2850';
    ctx.beginPath();
    ctx.arc(x, y, ORB_R - 1, 0.25, Math.PI - 0.25);
    ctx.quadraticCurveTo(x, y + 4, x + ORB_R - 1.2, y + 1.8);
    ctx.fill();
    ctx.fillStyle = '#fff6e6';
    disc(ctx, x - 2.6, y - 2.8, 2.2);
    ctx.fill();
}

// The little claw under the awning that holds the next orb.
export function drawClaw(ctx, x, y) {
    ctx.strokeStyle = LINE;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    const claw = () => {
        ctx.beginPath();
        ctx.moveTo(x, -4); ctx.lineTo(x, y - 14);
        ctx.moveTo(x - 10, y + 1); ctx.quadraticCurveTo(x - 12, y - 13, x, y - 13);
        ctx.quadraticCurveTo(x + 12, y - 13, x + 10, y + 1);
        ctx.stroke();
    };
    claw();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    claw();
    ctx.lineCap = 'butt';
}

// ─── Pictures for the shop, the bag and the bar at the top ───────────────────

const o = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const ball = (x, y, r, fill = '#ff5570') =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${o}/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.24}" fill="#fff6e6"/>`;
const star = (x, y, r, fill) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.48 : r;
        return (x + Math.cos(a) * d).toFixed(1) + ',' + (y + Math.sin(a) * d).toFixed(1);
    });
    return `<polygon points="${pts.join(' ')}" fill="${fill}" ${o}/>`;
};
const coin = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd166" ${o}/><rect x="${x - r * 0.3}" y="${y - r * 0.3}" width="${r * 0.6}" height="${r * 0.6}" rx="1" fill="${LINE}"/>`;

const PICTURES = {
    orb: ball(24, 24, 16),
    coin: coin(24, 24, 17),
    // an iron ball with a weight's handle
    heavy: `<path d="M17,15 V8 H31 V15" fill="none" ${o}/><path d="M12,15 H36 L42,41 H6Z" fill="#5b3fa8" ${o}/><path d="M7.5,35 H40.5 L42,41 H6Z" fill="#3d2a78"/><path d="M12,15 H36 L42,41 H6Z" fill="none" ${o}/><path d="M24,21 V33 M18,27 H30" stroke="#fff6e6" stroke-width="4" stroke-linecap="round"/>`,
    magnet: `<path d="M8,8 H18 V26 A6,6 0 0,0 30,26 V8 H40 V26 A16,16 0 0,1 8,26Z" fill="#ff5570" ${o}/><path d="M8,8 H18 V16 H8Z M30,8 H40 V16 H30Z" fill="#ffe3b8" ${o}/>`,
    split: `<path d="M24,6 V18 M24,18 L14,28 M24,18 L34,28" fill="none" stroke="#ffe3b8" stroke-width="3" stroke-dasharray="1 6" stroke-linecap="round"/>${ball(13, 33, 9)}${ball(35, 33, 9)}`,
    golden: star(24, 25, 19, '#ffd166') + `<path d="M17,22 L24,14" stroke="#fff6e6" stroke-width="3" stroke-linecap="round"/>`,
    extra: ball(20, 27, 14) + `<circle cx="36" cy="13" r="9" fill="#6ff5d0" ${o}/><path d="M36,9 V17 M32,13 H40" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>`,
    bouncy: `${ball(24, 15, 10)}<path d="M12,30 H36 L14,36 H34 L12,42 H36" fill="none" stroke="${LINE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M12,30 H36 L14,36 H34 L12,42 H36" fill="none" stroke="#6ff5d0" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`,
    coinx2: coin(31, 18, 12) + coin(18, 30, 13),
    ghost: `<path d="M9,42 V22 A15,15 0 0,1 39,22 V42 L34,37 L29,42 L24,37 L19,42 L14,37Z" fill="#f1edff" ${o}/><circle cx="19" cy="22" r="2.8" fill="${LINE}"/><circle cx="29" cy="22" r="2.8" fill="${LINE}"/>`,
    upgrade: `<circle cx="14" cy="34" r="8" fill="${PEG_COLORS.blue}" ${o}/><path d="M22,28 L27,23" stroke="#ffe3b8" stroke-width="3.5" stroke-linecap="round"/>${star(34, 15, 11, '#ffd166')}`
};

export const picture = id => `<svg viewBox="0 0 48 48" aria-hidden="true">${PICTURES[id]}</svg>`;

// A peg as it looks on the board, for the rules.
export function pegPicture(type) {
    const pic = document.createElement('canvas'), ctx = pic.getContext('2d');
    pic.width = pic.height = 66;
    ctx.scale(3, 3);
    drawPeg(ctx, { x: 11, y: 11, type, flash: 0 }, false);
    return pic;
}
