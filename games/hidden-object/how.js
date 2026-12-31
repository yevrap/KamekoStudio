// How to play, in pictures (shared/how.js).
import { how, hand, tick } from '../../shared/how.js';
import { fill, put, INK, LINE } from '../../shared/how-art.js';
import { svgOf } from './art.js';

const thing = (name, x, y, size = 30) => put(svgOf(name), x - size / 2, y - size / 2, size);
const room = (x, y, color, done) => `<rect x="${x}" y="${y}" width="32" height="24" rx="4" fill="${color}" ${INK}/>${done ? tick(x + 16, y + 12, .8) : ''}`;

export const cards = () => how([
    [`${fill('#4a3390')}<rect x="10" y="12" width="40" height="76" rx="8" fill="#fff6e6" ${INK}/>` + thing('Key', 30, 32) + thing('Apple', 30, 66)
        + thing('Books', 78, 30) + thing('Ghost', 82, 74) + thing('Star', 142, 76, 26) + thing('Mushroom', 142, 26, 26) + thing('Key', 114, 44, 34) + hand(114, 52), 'Find what’s on the list'],
    [`${fill('#4a3390')}<path d="M14,34 L64,8 L114,34Z" fill="#ff8570" ${INK}/>` + room(30, 34, '#7a5fd0', true) + room(66, 34, '#58b1f0', true) + room(30, 60, '#ffb074') + room(66, 60, '#4fae6a')
        + `<circle cx="134" cy="50" r="18" fill="#fff6e6" ${INK}/><path d="M134,50 V32 A18,18 0 0 1 134,68Z" fill="#ff5570"/><circle cx="134" cy="50" r="18" fill="none" ${INK}/><path d="M134,38 V50 L142,55" fill="none" stroke="${LINE}" stroke-width="3.4" stroke-linecap="round"/>`, 'Clear six rooms in time']
]);
