// How to play, in pictures (shared/how.js).
import { how, hand, arrow, tick, cross } from '../../shared/how.js';
import { fill, say, stamp, dots, INK, LINE } from '../../shared/how-art.js';
import { TTYPES } from './constants.js';
import { drawTowerKey } from './art.js';

const GRASS = fill('#2a9d9a');
const road = y => `<path d="M-6,${y} H166" stroke="${LINE}" stroke-width="29"/><path d="M-6,${y} H166" stroke="#ffc99a" stroke-width="23"/>`;
const tower = (i, x, y, size = 1.2) => stamp(c => { c.scale(size, size); drawTowerKey(c, TTYPES[i], 20, 20); }, x - 20 * size, y - 20 * size, 40 * size, 44 * size);
const ghost = (x, y, size = 1.2) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-10,8 V-2 A10,10 0 0 1 10,-2 V8 L5,4 L0,8 L-5,4Z" fill="#ff5570" ${INK}/><circle cx="-4" cy="-3" r="3.2" fill="#fff6e6"/><circle cx="4" cy="-3" r="3.2" fill="#fff6e6"/><circle cx="-5" cy="-2.4" r="1.6" fill="${LINE}"/><circle cx="3" cy="-2.4" r="1.6" fill="${LINE}"/></g>`;
const bubble = (x, y, words) => `<path d="M${x},${y} h50 a8,8 0 0 1 8,8 v18 a8,8 0 0 1 -8,8 h-30 l-8,9 v-9 h-12 a8,8 0 0 1 -8,-8 v-18 a8,8 0 0 1 8,-8Z" fill="#fff6e6" ${INK}/><text x="${x + 25}" y="${y + 23}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="17" font-weight="800" fill="${LINE}">${words}</text>`;

export const cards = () => how([
    [GRASS + bubble(16, 30, '2 + 2') + tick(66, 72, 1.3) + arrow(82, 46, 104, 46) + tower(0, 132, 48, 1.5), 'Right answer: you get a tower'],
    [GRASS + road(82) + tower(2, 34, 36, 1.35) + dots('M52,46 L108,74', '#ffd166', 5) + ghost(122, 80, 1.3), 'Towers shoot by themselves'],
    [GRASS + TTYPES.map((t, i) => tower(i, 22 + i * 38.6, 40, 1.05) + (t.streak ? say(22 + i * 38.6, 86, t.streak, 19) : say(22 + i * 38.6, 86, 1, 19))).join(''), 'Right in a row: better towers'],
    [GRASS + bubble(16, 30, '2 + 2') + cross(66, 72, 1.4) + arrow(82, 46, 104, 46) + say(132, 53, '0', 34), 'Wrong answer: start the row again'],
    [GRASS + '<circle cx="124" cy="46" r="9" fill="#6ff5d0" ' + INK + '/>' + `<g opacity=".95">${tower(1, 36, 44, 1.3)}</g><rect x="13" y="20" width="46" height="53" rx="12" fill="none" stroke="#ff9a4d" stroke-width="4"/>` + arrow(66, 40, 108, 40, 14) + hand(124, 48), 'Tap a tower, then a new spot'],
    [GRASS + road(30) + road(74) + ghost(30, 28) + ghost(62, 28) + ghost(94, 28) + arrow(112, 28, 148, 28) + ghost(30, 72) + arrow(48, 72, 66, 72) + say(118, 79, 'Chill', 20, '#6ff5d0'), 'You can’t lose. Chill is slower']
]);
