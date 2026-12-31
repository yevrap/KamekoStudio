// What the how-to-play pictures are put together from: a game's own art, placed in the
// 160 × 100 scene of a card. The cards and the marks on them are in how.js.
import { faceSvg } from './deck.js';

export const LINE = '#3a1030';
/** What every drawn thing has: the outline of the arcade's look. */
export const INK = `stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

export const fill = color => `<rect width="160" height="100" fill="${color}"/>`;

/** A few big letters or numbers, centered on x. */
export const say = (x, y, words, size = 18, color = '#fff6e6') =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="850" font-size="${size}" fill="${color}" stroke="${LINE}" stroke-width="${size > 13 ? 4 : 3}" stroke-linejoin="round" paint-order="stroke">${words}</text>`;

/** The way something flies or walks, in dots. */
export const dots = (d, color = '#fff6e6', width = 3.6) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="0.1 8"/>`;

/** One of the game's own SVG pictures, in the box given. */
export const put = (svg, x, y, w, h = w) => svg.replace(/<svg [^>]*>/, tag =>
    tag.replace(/ (width|height|x|y)="[^"]*"/g, '').replace('<svg', `<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="visible"`));

/** What the game paints on a canvas. `draw` gets the context, one unit to one unit of the scene. */
export function stamp(draw, x = 0, y = 0, w = 160, h = 100) {
    const canvas = document.createElement('canvas');
    canvas.width = w * 4; canvas.height = h * 4;
    const ctx = canvas.getContext('2d');
    ctx.scale(4, 4);
    draw(ctx);
    return `<image href="${canvas.toDataURL()}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}

const LABELS = { jack: 'J', queen: 'Q', king: 'K', ace: 'A' };
/** A playing card with its middle at x, y. `gold` puts the trump's edge on it. */
export function card(suit, rank, x, y, { high = 62, turn = 0, gold = false, labels = LABELS } = {}) {
    const red = suit === 'hearts' || suit === 'diamonds';
    return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${high / 140}) translate(-50 -70)" color="${red ? '#d92d4f' : '#2a1238'}">`
        + `<rect width="100" height="140" rx="11" fill="#fff6e6"/>${put(faceSvg(suit, rank, labels[rank] || String(rank)), 0, 0, 100, 140).replace('overflow="visible"', '')}`
        + `<rect width="100" height="140" rx="11" fill="none" stroke="${LINE}" stroke-width="${gold ? 14 : 6}"/>${gold ? '<rect width="100" height="140" rx="11" fill="none" stroke="#ffd166" stroke-width="8"/>' : ''}</g>`;
}
