// How to play, in pictures (shared/how.js).
import { how, hand, arrow, tick, cross } from '../../shared/how.js';
import { fill, put, dots, LINE, INK } from '../../shared/how-art.js';
import { PLAYER, DRIFTER, PIN, EXIT } from './art.js';

const GRASS = '#58b36c', ICE = '#d4f0fc', SAND = '#f2c077', WATER = '#4a9de0';
const cube = (x, y, size = 34) => put(PLAYER, x - size / 2, y - size / 2, size);
const target = (x, y, r = 15) => [[1, '#ff5570'], [.68, '#fff6e6'], [.36, '#ff5570']].map(([k, color]) => `<circle cx="${x}" cy="${y}" r="${r * k}" fill="${color}" ${INK}/>`).join('');
// How far the cube goes on each ground after the same pull.
const glide = (color, y, long, mark) => `<rect y="${y}" width="160" height="33.4" fill="${color}"/>${mark}<path d="M34,${y + 17} H${long - 13}" stroke="${LINE}" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>${cube(20, y + 17, 23)}<g opacity=".95">${cube(long, y + 17, 23)}</g>`;

export const cards = () => how([
    [fill(GRASS) + dots('M42,56 H88') + cube(26, 56) + put(PIN, 104, 26, 26, 34) + hand(117, 62, .95) + arrow(48, 38, 92, 38, 8), 'Tap, and the cube is pulled there'],
    [fill(GRASS) + cube(28, 50) + dots('M52,50 H100', '#ffd166', 6) + target(126, 50, 20), 'Get close and it shoots'],
    [fill(GRASS) + target(24, 28, 11) + target(24, 72, 11) + tick(32, 32, .9) + tick(32, 76, .9) + cube(68, 50, 30) + arrow(88, 50, 108, 50) + put(EXIT, 112, 28, 44), 'All targets hit? Get out'],
    [`${fill(GRASS)}<defs><pattern id="mr-zone" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#ff5570"/><rect width="6" height="12" fill="${LINE}" opacity=".75"/></pattern></defs><rect x="88" y="18" width="58" height="64" fill="url(#mr-zone)" ${INK}/>` + put(DRIFTER, 16, 27, 46) + cross(60, 76, 1.3) + cross(138, 76, 1.3), 'Keep off drifters and red stripes'],
    [glide(GRASS, 0, 92, '') + glide(ICE, 33.3, 142, '<path d="M62,60 l10,-10 M108,46 l8,-8" stroke="#fff" stroke-width="4" stroke-linecap="round"/>') + glide(SAND, 66.6, 58, '<g fill="#a8703a"><circle cx="96" cy="80" r="1.6"/><circle cx="112" cy="90" r="1.6"/><circle cx="132" cy="78" r="1.6"/></g>'), 'You slide on ice, sand stops you'],
    [`${fill(WATER)}<path d="M100,24 q6,-7 12,0 t12,0 M116,78 q6,-7 12,0 t12,0 M12,82 q6,-7 12,0 t12,0" fill="none" stroke="#8fcdf8" stroke-width="3.4" stroke-linecap="round"/>` + dots('M50,50 H88') + cube(30, 50) + put(PIN, 118, 22, 26, 34) + `<g transform="translate(104 48)" opacity=".7">${put(PLAYER, -13, -13, 26)}</g>`, 'Water slows you down']
]);
