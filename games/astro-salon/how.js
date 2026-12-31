// The wheel, in pictures (shared/how.js). The words are in i18n.js.
import { how, arrow } from '../../shared/how.js';
import { fill, put, LINE } from '../../shared/how-art.js';
import { SIGNS } from './constants.js';
import { glyphPath, planetIcon } from './art.js';

const COLOR = { fire: '#ff8570', earth: '#6fc98a', air: '#7cc4f5', water: '#b79bff' };
const SKY = fill('#24124f');
const TURN = Math.PI / 6;
const sign = (id, x, y, size = 1, color = '#fff6e6') => `<g transform="translate(${x} ${y}) scale(${size}) translate(-12 -12)"><path d="${glyphPath(id)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
// The year as a wheel, Aries at the top. `lit` says which signs show their color.
const wheel = (x, y, r, lit, glyphs = true) => SIGNS.map(s => {
    const a = s.id * TURN - Math.PI / 2 - TURN / 2, b = a + TURN, at = (k, t) => `${(x + Math.cos(t) * r * k).toFixed(1)},${(y + Math.sin(t) * r * k).toFixed(1)}`;
    const mid = a + TURN / 2, on = lit(s);
    return `<path d="M${at(.5, a)} L${at(1, a)} A${r},${r} 0 0 1 ${at(1, b)} L${at(.5, b)} A${r * .5},${r * .5} 0 0 0 ${at(.5, a)}Z" fill="${on ? COLOR[s.el] : '#4a3390'}" stroke="${LINE}" stroke-width="1.8"/>`
        + (glyphs ? sign(s.id, x + Math.cos(mid) * r * .76, y + Math.sin(mid) * r * .76, r / 88, on ? LINE : '#a99be0') : '');
}).join('');
const trio = (el, x, y, words) => `<g>${SIGNS.filter(s => s.el === el).map((s, i) => sign(s.id, x + (i - 1) * 20, y, .72, COLOR[el])).join('')}</g><text x="${x}" y="${y + 24}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="12" fill="${COLOR[el]}">${words}</text>`;

/** `words` are the six lines under the scenes, `el` the names of the four elements, `date` when the year starts. */
export const cards = ({ words, el, date }) => how([
    SKY + wheel(80, 54, 41, s => s.id === 0) + arrow(94, 41, 88, 70, 12) + `<text x="28" y="18" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="12" fill="#ffd166">${date}</text>`,
    SKY + trio('fire', 42, 24, el.fire) + trio('air', 118, 24, el.air) + trio('earth', 42, 70, el.earth) + trio('water', 118, 70, el.water),
    SKY + `<g transform="translate(0 -24)">${pair('fire', 'air', el)}</g><g transform="translate(0 24)">${pair('earth', 'water', el)}</g>`,
    SKY + wheel(80, 50, 44, s => s.id === 4 || s.id === 10) + '<path d="M66,59 L94,41" stroke="#ffd166" stroke-width="4" stroke-linecap="round" stroke-dasharray="0.1 7"/>',
    SKY + [0, 1, 2].map(i => `<rect x="${12 + i * 47}" y="22" width="42" height="56" rx="8" fill="${['#ffd166', '#ffb074', '#8f7fc4'][i]}" stroke="${LINE}" stroke-width="2.6"/>` + sign(i, 33 + i * 47, 50, 1.2, LINE)).join(''),
    SKY + sign(4, 40, 50, 2.1, COLOR.fire) + arrow(70, 50, 90, 50) + `<g style="color:#ffd166">${put(planetIcon('sun'), 98, 26, 48)}</g>`
].map((picture, i) => [picture, words[i]]));
function pair(a, b, el) {
    return [[a, 42], [b, 118]].map(([k, x]) => `<rect x="${x - 30}" y="34" width="60" height="32" rx="16" fill="${COLOR[k]}" stroke="${LINE}" stroke-width="2.6"/><text x="${x}" y="54.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="12.5" fill="${LINE}">${el[k]}</text>`).join('')
        + `<path d="M80,58 C70,51 73,43 80,47 C87,43 90,51 80,58Z" fill="#ff5570" stroke="${LINE}" stroke-width="2"/>`;
}
