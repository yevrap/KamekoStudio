// The rules, in pictures (shared/how.js). The words are in i18n.js.
import { how, arrow, tick, cross } from '../../shared/how.js';
import { fill, put, card, INK, LINE } from '../../shared/how-art.js';
import { backSvg } from '../../shared/deck.js';

const TABLE = fill('#1f6a5c');
const back = (x, y, high, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${high / 140}) translate(-50 -70)"><rect width="100" height="140" rx="11" fill="#fff6e6"/>${put(backSvg('rose'), 0, 0, 100, 140)}<rect width="100" height="140" rx="11" fill="none" stroke="${LINE}" stroke-width="6"/></g>`;
const face = (x, y, r, sad) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd166" ${INK}/><circle cx="${x - r * .35}" cy="${y - r * .15}" r="${r * .13}" fill="${LINE}"/><circle cx="${x + r * .35}" cy="${y - r * .15}" r="${r * .13}" fill="${LINE}"/><path d="M${x - r * .4},${y + r * (sad ? .55 : .3)} Q${x},${y + r * (sad ? .15 : .75)} ${x + r * .4},${y + r * (sad ? .55 : .3)}" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>`;
const pile = (x, y) => [-16, -8, 0, 8, 16].map((t, i) => back(x + (i - 2) * 9, y + Math.abs(i - 2) * 1.5, 40, t)).join('');

/** `labels` are the letters on the picture cards, `words` the six lines under the scenes. */
export const cards = (words, labels) => {
  const c = (suit, rank, x, y, more) => card(suit, rank, x, y, { labels, ...more });
  return how([
    TABLE + face(36, 42, 20) + tick(54, 66, 1.2) + face(114, 30, 16, true) + pile(114, 72),
    TABLE + c('hearts', 8, 44, 50, { high: 72 }) + arrow(72, 50, 88, 50) + c('hearts', 'jack', 118, 50, { high: 72 }),
    TABLE + c('spades', 'ace', 44, 50, { high: 72 }) + arrow(72, 50, 88, 50) + c('diamonds', 6, 118, 50, { high: 72, gold: true }),
    TABLE + c('clubs', 9, 30, 50, { high: 60, turn: -6 }) + c('hearts', 9, 66, 50, { high: 60, turn: 5 }) + arrow(110, 50, 94, 50) + c('spades', 9, 134, 50, { high: 60 }),
    TABLE + c('clubs', 'king', 34, 36, { high: 56 }) + c('hearts', 'king', 70, 36, { high: 56 }) + cross(52, 74, 1.2) + arrow(94, 26, 118, 42, 6) + pile(122, 72),
    TABLE + c('clubs', 7, 34, 50, { high: 64 }) + c('diamonds', 7, 72, 50, { high: 64 }) + arrow(98, 50, 118, 50) + face(140, 50, 14, true)
  ].map((picture, i) => [picture, words[i]]));
};
