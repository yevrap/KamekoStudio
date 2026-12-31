// The rules, in pictures (shared/how.js). The words are in i18n.js.
import { how, arrow, tick, cross } from '../../shared/how.js';
import { fill, say, card, INK } from '../../shared/how-art.js';

const TABLE = fill('#1f6a5c');

/** `target` is the score to reach, `labels` are the letters on the picture cards, `words` the six lines under the scenes. */
export const cards = (words, labels, target) => {
    const c = (suit, rank, x, y, more) => card(suit, rank, x, y, { labels, ...more });
    const row = [['ace', 11], [10, 10], ['king', 4], ['queen', 3], ['jack', 2], [9, 0]];
    return how([
        `${TABLE}<path d="M56,22 h48 v20 a24,24 0 0 1 -48,0Z" fill="#ffd166" ${INK}/><path d="M56,28 h-14 c0,14 6,20 16,20 M104,28 h14 c0,14 -6,20 -16,20" fill="none" stroke="#3a1030" stroke-width="7"/><path d="M56,28 h-14 c0,14 6,20 16,20 M104,28 h14 c0,14 -6,20 -16,20" fill="none" stroke="#ffd166" stroke-width="3"/><path d="M74,65 h12 v9 h12 v8 h-36 v-8 h12Z" fill="#ffb074" ${INK}/>` + say(80, 48, target, 16),
        TABLE + row.map(([rank, points], i) => c('spades', rank, 15 + i * 26, 36, { high: 34 }) + say(15 + i * 26, 76, points, 15, points > 9 ? '#ffd166' : '#fff6e6')).join(''),
        `${TABLE}<path d="M20,18 h52 a8,8 0 0 1 8,8 v20 a8,8 0 0 1 -8,8 h-34 l-10,11 v-11 h-8 a8,8 0 0 1 -8,-8 v-20 a8,8 0 0 1 8,-8Z" fill="#fff6e6" ${INK}/><text x="46" y="43" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="850" font-size="20" fill="#3a1030">120</text>` + tick(98, 32, 1.1) + say(133, 39, '+120', 18, '#6ff5d0') + cross(98, 70, 1.1) + say(133, 77, '−120', 18, '#ff8ea0'),
        TABLE + c('hearts', 9, 34, 50, { high: 62 }) + arrow(62, 34, 82, 30) + c('hearts', 'king', 106, 28, { high: 46 }) + tick(136, 32, 1.1) + arrow(62, 66, 82, 70) + c('clubs', 'ace', 106, 75, { high: 46 }) + cross(136, 74, 1.1),
        TABLE + c('spades', 'ace', 44, 50, { high: 70 }) + arrow(72, 50, 88, 50) + c('diamonds', 9, 118, 50, { high: 70, gold: true }),
        TABLE + c('hearts', 'king', 30, 50, { high: 66, turn: -7 }) + c('hearts', 'queen', 62, 50, { high: 66, turn: 7 }) + arrow(94, 50, 107, 50) + say(134, 57, '+100', 16, '#ffd166')
    ].map((picture, i) => [picture, words[i]]));
};
