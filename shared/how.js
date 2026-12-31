// How to play in pictures: the same cards in every game. Each card is one scene, drawn in a
// 160 × 100 box from the game's own art, with a few words under it. Styles: how.css.
// The marks below mean the same thing everywhere. Rules: docs/planning/art-direction.md.

const LINE = '#3a1030';
const mark = (x, y, size, inner) => `<g transform="translate(${x} ${y}) scale(${size})" stroke="${LINE}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
const twice = (d, color, width) => `<path d="${d}" fill="none" stroke-width="${width + 4}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;

/** A pointing hand: "tap here" or "drag". The fingertip is at x, y. */
export const hand = (x, y, size = 1) => mark(x, y, size, `<path fill="#fff6e6" stroke-width="2.6" d="M-3.5,3 C-3.5,-1.5 3.5,-1.5 3.5,3 V14 L13,16.5 C16,17.5 17,19.5 16.5,22 L14.5,31 H-2 L-10,21.5 C-12,18.5 -8.5,16 -6,18 L-3.5,20Z"/><path fill="none" stroke-width="2" d="M3.5,14 V19 M8.5,16 V20"/>`);

/** A mint arrow from one point to another: "this happens". `bend` curves it, to the left of its way when positive. */
export function arrow(x1, y1, x2, y2, bend = 0) {
    const dx = x2 - x1, dy = y2 - y1, long = Math.hypot(dx, dy) || 1;
    const cx = (x1 + x2) / 2 + dy / long * bend, cy = (y1 + y2) / 2 - dx / long * bend;
    const turn = Math.atan2(y2 - cy, x2 - cx), at = side => `${(x2 - Math.cos(turn + side) * 8).toFixed(1)},${(y2 - Math.sin(turn + side) * 8).toFixed(1)}`;
    return mark(0, 0, 1, twice(`M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2} M${at(.7)} L${x2},${y2} L${at(-.7)}`, '#6ff5d0', 3.6));
}

/** A mint tick: good. */
export const tick = (x, y, size = 1) => mark(x, y, size, twice('M-7,0 L-2,6 L8,-6', '#6ff5d0', 4.5));

/** A rose cross: bad, or not allowed. */
export const cross = (x, y, size = 1) => mark(x, y, size, twice('M-6,-6 L6,6 M6,-6 L-6,6', '#ff5570', 4.5));

/**
 * The cards, as HTML. `cards` is a list of [picture, words]: the picture is what goes inside
 * an <svg viewBox="0 0 160 100">, or a canvas already painted at that shape.
 */
export const how = cards => `<ul class="how">${cards.map(([picture, words]) => `<li>${typeof picture === 'string'
    ? `<svg viewBox="0 0 160 100" aria-hidden="true">${picture}</svg>`
    : `<img src="${picture.toDataURL()}" alt="">`}<b>${words}</b></li>`).join('')}</ul>`;
