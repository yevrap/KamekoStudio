// How to play, in pictures (shared/how.js), for the controls this player has.
import { how, hand, arrow } from '../../shared/how.js';
import { fill, dots, INK, LINE } from '../../shared/how-art.js';

const WATER = fill('#3cc6bd'), BANK = `fill="#2d6a58" ${INK}`;
const banks = `<path d="M-4,-4 H16 C24,30 8,60 18,104 H-4Z M164,-4 H144 C136,30 152,60 142,104 H164Z" ${BANK}/>`;
const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0,-20 L10,4 H-10Z" fill="#1f5a50" ${INK}/></g>`;
const boat = (x, y, s = .42, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M-20,42 C-44,52 -60,60 -76,60 M20,42 C44,52 60,60 76,60" fill="none" stroke="#fff6e6" stroke-width="6" stroke-linecap="round" opacity=".8"/><g stroke="${LINE}" stroke-width="6" stroke-linejoin="round"><path d="M0,-56 C28,-30 36,6 28,44 L-28,44 C-36,6 -28,-30 0,-56Z" fill="#ff8570"/><path d="M0,-40 C16,-20 22,6 17,30 L-17,30 C-22,6 -16,-20 0,-40Z" fill="#9c2850" stroke="none"/><rect x="-22" y="2" width="44" height="12" rx="4" fill="#ffb074" stroke-width="4"/><circle cy="-6" r="11" fill="#ffe3b8" stroke-width="4"/><path d="M-12,-8 C-10,-24 10,-24 12,-8Z" fill="#ffd166" stroke-width="4"/></g></g>`;
const rock = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-20,12 C-22,-8 -4,-16 8,-6 C20,-6 22,8 16,12Z" fill="#8f86a8" ${INK}/>`;
const crate = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-13" y="-13" width="26" height="26" rx="4" fill="#ffb074" ${INK}/><path d="M-13,-4 H13 M-13,5 H13" stroke="${LINE}" stroke-width="2"/></g>`;
const shot = (x, y) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#ffd166" ${INK}/>`;
const key = (x, d) => `<rect x="${x - 12}" y="66" width="24" height="24" rx="6" fill="#fff6e6" ${INK}/><path d="${d}" transform="translate(${x} 78)" fill="none" stroke="${LINE}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;

export const cards = ({ touch, autoFire }) => how([
    [WATER + banks + `<g opacity=".4">${boat(50, 40)}</g>` + boat(108, 40) + arrow(66, 18, 94, 18, 6) + (touch ? hand(86, 66, .95) : key(66, 'M5,0 H-5 M-1,-4 L-5,0 L-1,4') + key(94, 'M-5,0 H5 M1,-4 L5,0 L1,4')), touch ? 'Drag to steer' : 'Steer with the mouse or ← →'],
    [`${WATER}<path d="M-4,-4 H10 C10,30 40,60 44,104 H-4Z M164,-4 H150 C150,30 120,60 116,104 H164Z M46,-4 H114 C112,20 94,40 80,50 C66,40 48,20 46,-4Z" ${BANK}/>` + tree(80, 24) + tree(64, 12, .7) + tree(97, 12, .7) + boat(80, 80, .34) + arrow(62, 66, 38, 26, 5) + arrow(98, 66, 122, 26, -5), 'Pick a side, reach the sea'],
    [WATER + banks + rock(80, 22, 1.15) + shot(80, 46) + (autoFire || !touch ? '' : hand(122, 58, .95)) + boat(80, 76, .36), autoFire ? 'Dodge. The boat shoots by itself' : touch ? 'Tap to shoot, or dodge' : 'Click or Space to shoot, or dodge'],
    [WATER + banks + crate(52, 42) + boat(48, 82, .3) + arrow(74, 42, 94, 42) + shot(110, 30) + shot(126, 42) + shot(110, 54), 'Crates give you more shots']
]);
