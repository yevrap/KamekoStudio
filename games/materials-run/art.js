// art.js — the grounds, the player, the drifters, the target, the pins and the
// icons. Drawn here by AI as stand-ins until Yev's own pieces
// (docs/planning/readiness.md). Colors: docs/planning/art-direction.md.

import { ZONE_SIZE } from './constants.js';

const LINE = '#3a1030';
const GROUNDS = {
    night: {
        grass: { fill: '#3f9a62', other: '#3a9059', mark: '#2a7048', light: '#6fc98a' },
        water: { fill: '#3178c4', other: '#2d70ba', mark: '#8fcdf8' },
        ice: { fill: '#a9d8f0', other: '#a0d0ea', mark: '#ffffff', light: '#7fb4dc' },
        sand: { fill: '#dba560', other: '#d39d58', mark: '#a8703a', light: '#f2c98a' }
    },
    day: {
        grass: { fill: '#74cc7c', other: '#6cc475', mark: '#3f9a55', light: '#a8e8a4' },
        water: { fill: '#58b1f0', other: '#50a9e8', mark: '#dff2ff' },
        ice: { fill: '#dcf4ff', other: '#d1edfb', mark: '#ffffff', light: '#9cd0ee' },
        sand: { fill: '#ffd894', other: '#fbd08a', mark: '#c98f4c', light: '#ffeec4' }
    }
};

function seeded(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

/** Paints the whole board, `unit` canvas pixels to a cell. `grid` is rows of ground names. */
export function paintGround(ctx, grid, unit, dark) {
    const colors = GROUNDS[dark ? 'night' : 'day'];
    const rows = grid.length, cols = grid[0].length, random = seeded(rows * 31 + cols);
    grid.forEach((row, y) => row.forEach((ground, x) => {
        ctx.fillStyle = (x + y) % 2 ? colors[ground].fill : colors[ground].other;
        ctx.fillRect(x * unit, y * unit, unit + 1, unit + 1);
    }));

    ctx.lineCap = ctx.lineJoin = 'round';
    const stroke = (color, width, draw) => { ctx.strokeStyle = color; ctx.lineWidth = width * unit; ctx.beginPath(); draw(); ctx.stroke(); };
    // A few marks in every zone, on a loose grid so they never crowd together.
    const marks = {
        grass: (x, y, c) => stroke(random() < 0.4 ? c.light : c.mark, 0.09, () => {
            for (const lean of [-0.22, 0, 0.22]) { ctx.moveTo(x + lean * 0.5 * unit, y); ctx.lineTo(x + lean * unit, y - (0.36 - Math.abs(lean) * 0.5) * unit); }
        }),
        water: (x, y, c) => stroke(c.mark, 0.09, () => {
            ctx.moveTo(x - 0.5 * unit, y); ctx.quadraticCurveTo(x - 0.25 * unit, y - 0.26 * unit, x, y); ctx.quadraticCurveTo(x + 0.25 * unit, y + 0.26 * unit, x + 0.5 * unit, y);
        }),
        ice: (x, y, c) => {
            stroke(random() < 0.35 ? c.light : c.mark, 0.13, () => { ctx.moveTo(x - 0.35 * unit, y + 0.35 * unit); ctx.lineTo(x + 0.35 * unit, y - 0.35 * unit); });
            stroke(c.mark, 0.09, () => { ctx.moveTo(x + 0.1 * unit, y + 0.4 * unit); ctx.lineTo(x + 0.4 * unit, y + 0.1 * unit); });
        },
        sand: (x, y, c) => {
            for (const [dx, dy] of [[0, 0], [0.4, 0.22], [-0.25, 0.4]]) {
                ctx.fillStyle = random() < 0.4 ? c.light : c.mark;
                ctx.beginPath(); ctx.arc(x + dx * unit, y + dy * unit, 0.075 * unit, 0, 7); ctx.fill();
            }
        }
    };
    for (let zy = 0; zy < rows; zy += ZONE_SIZE) for (let zx = 0; zx < cols; zx += ZONE_SIZE) {
        const ground = grid[zy][zx];
        for (let i = 0; i < 9; i++) {
            if (random() < 0.3) continue;
            const x = zx + (i % 3 + 0.25 + random() * 0.5) * ZONE_SIZE / 3, y = zy + (Math.floor(i / 3) + 0.3 + random() * 0.45) * ZONE_SIZE / 3;
            marks[ground](x * unit, y * unit, colors[ground]);
        }
    }

    // A line wherever one ground meets another.
    stroke(dark ? '#2a1450' : LINE, 0.13, () => {
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            if (x && grid[y][x] !== grid[y][x - 1]) { ctx.moveTo(x * unit, y * unit); ctx.lineTo(x * unit, (y + 1) * unit); }
            if (y && grid[y][x] !== grid[y - 1][x]) { ctx.moveTo(x * unit, y * unit); ctx.lineTo((x + 1) * unit, y * unit); }
        }
    });
}

const picture = (box, inner) => `<svg viewBox="${box}" aria-hidden="true" stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</svg>`;

/** The player: the coral cube from the cover. It turns as it curves. */
export const PLAYER = picture('-20 -20 40 40', `
    <rect x="-17" y="-17" width="34" height="34" rx="8" fill="#ff8570"/><path d="M-12,-11.5 H12" stroke="#ffc2b0" stroke-width="4"/>
    <g fill="#fff6e6" stroke-width="2.2"><circle cx="-6.5" cy="-1.5" r="5"/><circle cx="6.5" cy="-1.5" r="5"/></g>
    <g fill="${LINE}" stroke="none"><circle cx="-5.5" cy="-1" r="2.3"/><circle cx="7.5" cy="-1" r="2.3"/></g>
    <path d="M-5,8 Q0,12.5 5,8"/>`);

/** What must not be touched: a violet drifter with a scowl. */
export const DRIFTER = picture('-20 -20 40 40', `
    <path fill="#7a5fd0" d="M0,-17 L5,-12 L12,-13 L12,-6 L17,0 L12,6 L12,13 L5,12 L0,17 L-5,12 L-12,13 L-12,6 L-17,0 L-12,-6 L-12,-13 L-5,-12Z"/>
    <g fill="#fff6e6" stroke-width="2"><circle cx="-4.5" cy="0" r="4"/><circle cx="4.5" cy="0" r="4"/></g>
    <g fill="${LINE}" stroke="none"><circle cx="-3.8" cy="1" r="1.8"/><circle cx="3.8" cy="1" r="1.8"/></g>
    <path d="M-9,-6 L-2,-3 M9,-6 L2,-3 M-3.5,8 L3.5,8"/>`);

/** Its tip is at the middle of the bottom edge. */
export const PIN = picture('-13 -32 26 34', '<path fill="#6ff5d0" d="M0,0 C-3,-8 -10,-11 -10,-20 A10,10 0 0 1 10,-20 C10,-11 3,-8 0,0Z"/><circle cy="-20" r="3.6" fill="#fff6e6" stroke-width="2.4"/>');

/** The way out: a mint arch with a light in it. */
export const EXIT = picture('-26 -26 52 52', `
    <path fill="#6ff5d0" d="M-21,22 V-3 A21,21 0 0 1 21,-3 V22 H12 V-2 A12,12 0 0 0 -12,-2 V22Z"/>
    <path fill="#ffd166" stroke="none" d="M-10.5,22 V-2 A10.5,10.5 0 0 1 10.5,-2 V22Z"/>
    <path fill="#fff6e6" stroke-width="2.4" d="M-3,14 V5 H-8 L0,-6 L8,5 H3 V14Z"/>`);

const icon = inner => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
export const ICONS = {
    cup: icon('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H4c0 3 1 5 3.5 5M17 5.5h3c0 3-1 5-3.5 5M12 14v4M8 20h8"/>'),
    leave: icon('<path d="m6 6 12 12M18 6 6 18"/>')
};
