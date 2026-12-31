// How to play, in pictures (shared/how.js).
import { how, hand, arrow, tick } from '../../shared/how.js';
import { fill, put, say, stamp, dots, INK } from '../../shared/how-art.js';
import { drawPeg, drawOrb, drawClaw, picture } from './art.js';

const WALL = fill('#2b1a59');
const peg = (type, x, y, size = 1) => stamp(c => { c.scale(size, size); drawPeg(c, { x: 14, y: 14, type, flash: 0 }, false); }, x - 14 * size, y - 14 * size, 28 * size, 28 * size);
const orb = (x, y, size = 1) => stamp(c => { c.scale(size, size); drawOrb(c, 14, 14); }, x - 14 * size, y - 14 * size, 28 * size, 28 * size);
const tray = (x, w, times, color, ink = '#fff6e6') => `<path d="M${x},106 V72 a8,8 0 0 1 8,-8 h${w - 16} a8,8 0 0 1 8,8 V106Z" fill="${color}" ${INK}/><text x="${x + w / 2}" y="90" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="850" fill="${ink}">${times}</text>`;

export const cards = () => how([
    [WALL + stamp(c => { drawClaw(c, 50, 30); drawOrb(c, 50, 30); }) + dots('M50,46 C56,64 84,58 88,84') + peg('blue', 72, 88, .9) + peg('gold', 112, 74, .9) + peg('blue', 30, 78, .9) + arrow(70, 22, 104, 22) + hand(122, 22), 'Drag to aim, let go'],
    [WALL + peg('blue', 26, 28, 1.6) + say(58, 35, '10', 19) + peg('gold', 102, 28, 1.6) + say(136, 35, '40', 19) + peg('mult', 26, 72, 1.6) + say(60, 79, '+1×', 19) + peg('coin', 102, 72, 1.6) + put(picture('coin'), 122, 57, 30), 'Hit pegs for points and coins'],
    [WALL + dots('M66,8 C60,26 84,30 79,42') + tray(8, 40, '×2', '#2a9d9a') + tray(54, 52, '×5', '#ffd166', '#3a1030') + tray(112, 40, '×2', '#2a9d9a') + orb(80, 54, 1.25), 'The tray multiplies it all'],
    [WALL + `<rect x="14" y="20" width="132" height="20" rx="10" fill="#180f38" ${INK}/><rect x="17" y="23" width="126" height="14" rx="7" fill="#6ff5d0"/>` + tick(80, 31, 1.2) + orb(56, 70, 1.2) + orb(88, 70, 1.2) + `<circle cx="118" cy="70" r="10" fill="none" stroke="#8f7fc4" stroke-width="2.6" stroke-dasharray="4 5"/>`, 'Fill the score before orbs run out']
]);
