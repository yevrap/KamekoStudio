// How to play, in pictures (shared/how.js).
import { how, hand, arrow, tick, cross } from '../../shared/how.js';
import { fill, dots, INK } from '../../shared/how-art.js';

const NIGHT = fill('#2b2560');
const lantern = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="#ff9a4d" opacity=".4"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff0c8" ${INK}/>`;
const cold = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a9c4ff" ${INK}/>`;
const bat = (x, y, turn, color = '#ff9a4d') => `<rect x="-5" y="-7" width="48" height="14" rx="7" transform="translate(${x} ${y}) rotate(${turn})" fill="${color}" ${INK}/>`;
const house = (x, y, on) => (on ? `<circle cx="${x}" cy="${y}" r="27" fill="#ffd166" opacity=".35"/>` : '')
    + `<path d="M${x - 17},${y + 17} V${y - 3} L${x},${y - 17} L${x + 17},${y - 3} V${y + 17}Z" fill="#ff8570" ${INK}/><rect x="${x - 7}" y="${y - 3}" width="14" height="13" rx="2" fill="${on ? '#ffd166' : '#8c7fd0'}" ${INK}/>`;
const lamp = (x, y, on) => (on ? `<circle cx="${x}" cy="${y}" r="24" fill="#ffd166" opacity=".35"/>` : '')
    + `<path d="M${x},${y} V${y + 26}" ${INK}/><circle cx="${x}" cy="${y}" r="9" fill="${on ? '#ffd166' : '#8c7fd0'}" ${INK}/>`;

export const cards = one => how([
    [NIGHT + (one
        ? bat(34, 46, -24) + bat(126, 46, 156 + 48, '#b0764f') + cold(56, 16) + hand(80, 62)
        : bat(34, 40, -24) + bat(126, 40, 204) + hand(34, 62) + hand(122, 62)),
        one ? 'Press anywhere to flip' : 'Left side, right side: flip'],
    [NIGHT + bat(28, 78, -26) + cold(40, 40) + dots('M44,52 L52,62') + arrow(66, 52, 98, 30) + lantern(118, 24), 'Flip the lantern and it burns'],
    [NIGHT + lantern(28, 30, 8) + arrow(44, 32, 62, 38) + house(84, 42, true) + tick(112, 30, .9) + cold(132, 72, 8) + cross(146, 54, .8) + lamp(112, 62, false), 'Burning, it lights what it touches'],
    [fill('#ffb38a') + `<circle cx="80" cy="92" r="34" fill="#ffe3b8"/>` + house(36, 56, true) + house(124, 56, true) + lamp(80, 36, true), 'Light everything to bring morning']
]);
