// How to play, in pictures (shared/how.js).
import { how, hand, arrow } from '../../shared/how.js';
import { fill, dots, INK } from '../../shared/how-art.js';

const SKY = fill('#33186a') + [[14, 12], [58, 88], [96, 9], [148, 62], [120, 92], [40, 24], [152, 18]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1 : 1.5}" fill="#ffe3b8"/>`).join('');
const comet = (x, y, turn = 0, tail = true, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${tail ? '<path d="M-3,-7 L-30,0 L-3,7Z" fill="#ff8570" opacity=".85"/><path d="M-3,-4 L-20,0 L-3,4Z" fill="#ffd166"/>' : ''}<circle r="8" fill="#fff6e6" ${INK}/></g>`;
const planet = (x, y, r, color = '#2a9d9a', stripe = '#6ff5d0') => `<g transform="translate(${x} ${y}) scale(${r / 52})"><circle r="52" fill="${color}"/><path d="M-48,-14 C-20,-2 10,-28 46,-20 M-50,12 C-20,22 14,2 50,14" fill="none" stroke="${stripe}" stroke-width="9" stroke-linecap="round" opacity=".7"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" ${INK}/>`;
const hole = (x, y, s = .34) => `<g transform="translate(${x} ${y}) scale(${s})"><g transform="rotate(-16)"><ellipse rx="94" ry="34" fill="#ff8570"/><ellipse rx="76" ry="25" fill="#ffd166"/></g><circle r="38" fill="#0a0618" stroke="#3a1030" stroke-width="7"/><path d="M0,-4 V-108" stroke="#fff6e6" stroke-width="8" stroke-linecap="round"/><path d="M4,-110 L54,-92 L4,-72Z" fill="#6ff5d0" stroke="#3a1030" stroke-width="6" stroke-linejoin="round"/></g>`;

const CARDS = [
    // how a shot goes, start to finish
    [SKY + comet(82, 38, 0, false) + '<path d="M72,43 L42,58" stroke="#ff8570" stroke-width="5" stroke-linecap="round"/>' + arrow(98, 30, 138, 12) + hand(36, 60, .95), 'Pull back, let go'],
    [SKY + planet(82, 66, 22) + dots('M20,70 C34,6 112,-2 134,56') + comet(136, 62, 74), 'Planets bend your shot'],
    [SKY + planet(80, 82, 34, '#8a63d8', '#c4a6ff') + dots('M12,22 C34,14 50,24 60,40') + comet(66, 42, 0, false) + arrow(84, 34, 128, 18, 4), 'Land softly, then go again'],
    [SKY + hole(112, 62, .42) + dots('M10,30 C30,28 56,34 78,48') + comet(80, 50, 30), 'Get into the black hole']
];

export const cards = () => how(CARDS);
/** Just the first and the last, for the start screen. The Guide has them all. */
export const startCards = () => how([CARDS[0], CARDS[3]]);
