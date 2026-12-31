// ═══════════════════════════════════════════════════════════════════════════
// SKY ART — the Moon at any phase, and the small wheels in lessons and charts.
// Same way round as the big wheel: Aries at the top, clockwise.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS } from './constants.js';
import { glyphPath, iconInner } from './art.js';
import { BODIES, signAt, turn } from './sky.js';

const LINE = '#3a1030';

// `age` in degrees: 0 new, 90 first quarter, 180 full. Lit side as seen from the north.
export function moonPic(age) {
    const a = turn(age), grow = a <= 180, k = grow ? a : 360 - a;
    const bulge = 8.5 * Math.abs(Math.cos(k * Math.PI / 180));
    return `<svg class="ic moon-pic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="#5a4a94" stroke="${LINE}" stroke-width="1.6"/>`
        + `<path transform="${grow ? '' : 'translate(24 0) scale(-1 1)'}" d="M12 3.500A8.500 8.500 0 0 1 12 20.500A${bulge.toFixed(2)} 8.500 0 0 ${k < 90 ? 0 : 1} 12 3.500Z" fill="#ffe3b8"/>`
        + `<circle cx="12" cy="12" r="8.5" fill="none" stroke="${LINE}" stroke-width="1.6"/></svg>`;
}

const at = (r, deg) => [150 + r * Math.cos(deg * Math.PI / 180), 150 + r * Math.sin(deg * Math.PI / 180)].map(n => n.toFixed(1)).join(' ');
const middle = id => id * 30 - 90;
const words = (r, deg, text, cls) => { const [x, y] = at(r, deg).split(' '); return `<text x="${x}" y="${+y + 6}" text-anchor="middle" class="${cls}">${text}</text>`; };

function ring(faded = () => false) {
    return SIGNS.map(s => {
        const m = middle(s.id), [x, y] = at(127, m).split(' ');
        return `<g${faded(s.id) ? ' opacity=".35"' : ''}><path class="w-${s.el}" stroke="${LINE}" stroke-width="2.500" stroke-linejoin="round" d="M${at(106, m - 15)}L${at(148, m - 15)}A148 148 0 0 1 ${at(148, m + 15)}L${at(106, m + 15)}A106 106 0 0 0 ${at(106, m - 15)}Z"/>`
            + `<path class="wedge-sym" transform="translate(${x - 13} ${y - 13}) scale(1.08)" d="${glyphPath(s.id)}"/></g>`;
    }).join('');
}
const wheel = inner => `<svg class="mini-wheel" viewBox="0 0 300 300" aria-hidden="true">${inner}</svg>`;
const houses = rising => SIGNS.map((_, i) => words(90, middle((rising + i) % 12), i + 1, i ? 'house-n' : 'house-n one')).join('');

/** The wheel on a lesson card. */
export function lessonWheel(kind, lang) {
    if (kind === 'signs') return wheel(ring() + `<g transform="translate(114 114) scale(3)">${iconInner('sun')}</g>`);
    if (kind === 'houses') return wheel(ring() + houses(0));
    const ids = { trine: [0, 4, 8], square: [0, 3, 6, 9], opposition: [0, 6] }[kind];
    return wheel(ring(id => !ids.includes(id)) + `<path class="aspect" d="M${ids.map(id => at(104, middle(id))).join('L')}Z"/>`);
}

/** A birth chart: every body where it was, and the houses when the rising sign is known. */
export function chartWheel(chart) {
    // 0 Aries is the edge of the top wedge; crowded planets move apart to stay readable
    const spots = BODIES.map(b => ({ b, deg: chart.at[b] - 105 })).sort((p, q) => p.deg - q.deg);
    for (let round = 0; round < 60; round++) {
        spots.forEach((p, i) => {
            const q = spots[(i + 1) % spots.length], gap = turn(q.deg - p.deg);
            if (gap < 21) { p.deg -= (21 - gap) / 2; q.deg += (21 - gap) / 2; }
        });
    }
    const rising = chart.rising === null ? '' : houses(signAt(chart.rising));
    return wheel(ring() + rising + spots.map(({ b, deg }) => {
        const [x, y] = at(64, deg).split(' ');
        const real = chart.at[b] - 105;
        return `<path class="ray" d="M${at(104, real)}L${at(99, real)}"/><g transform="translate(${x - 13} ${y - 13}) scale(1.08)">${iconInner(b === 'moon' ? 'moonface' : b)}</g>`;
    }).join(''));
}
