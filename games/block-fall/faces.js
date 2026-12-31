// The small faces on Block Fall's pieces: where each one is and what it does. The flat page and
// VR both draw this list. They watch the shape in your hand, and the waiting ones the dot on
// their turntable. They blink now and then, and smile once
// they have joined. The gray ones sleep.
import { COLS, turned, widthOf, heightOf } from './rules.js';
import { MEET, SMALL, DOT } from './gameplay.js';

/** Where a face goes on a piece: its middle if that is on it, or the block nearest to that. */
export function faceAt(cells) {
    const mid = cells.reduce(([a, b], [x, y]) => [a + (x + 0.5) / cells.length, b + (y + 0.5) / cells.length], [0, 0]);
    const has = (x, y) => cells.some(([a, b]) => a === x && b === y);
    const on = [-0.3, 0.3].every(dx => [-0.2, 0.2].every(dy => has(Math.floor(mid[0] + dx), Math.floor(mid[1] + dy))));
    if (on) return { x: mid[0], y: mid[1] };
    const far = ([x, y]) => Math.hypot(x + 0.5 - mid[0], y + 0.5 - mid[1]);
    const [x, y] = cells.reduce((a, b) => (far(b) < far(a) - 0.01 ? b : a));
    return { x: x + 0.5, y: y + 0.5 };
}
export const EYE = { apart: 0.17, r: 0.125, pupil: 0.07 };
const EYES = EYE.r - EYE.pupil + 0.005;  // how far a pupil moves to look at something
const lookFrom = (x, y, to) => {
    if (!to) return [0, 0];
    const dx = to.x - x, dy = to.y - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d) * EYES / d;
    return [dx * k, dy * k];
};
// Each blinks in its own time. From 0, shut, to 1, open.
const lids = (time, n) => { const t = (time + n * 1.37) % (3.6 + n % 5 * 0.5); return t < 0.16 ? Math.abs(t / 0.08 - 1) : 1; };

/** Every face to draw: { x, y, k, turn, look: [x, y], open, mood, slot? }, mood awake, happy or asleep. big: how much larger its eyes are. */
export function faces(g) {
    const list = [], hand = g.inHand(), glad = g.preview();
    const watch = hand || (g.phase === 'set' || g.phase === 'meet' ? g.justSet : null);
    const add = (x, y, n, more) => list.push({ x, y, k: 1, turn: 0, look: lookFrom(x, y, watch), open: lids(g.time, n), mood: 'awake', ...more });
    const pieces = new Map(), going = new Set(g.clearing);
    g.board.forEach((block, i) => {
        if (!block) return;
        if (!pieces.has(block.id)) pieces.set(block.id, { block, fall: g.offset[i], left: [], going: [] });
        pieces.get(block.id)[going.has(i) ? 'going' : 'left'].push([i % COLS, Math.floor(i / COLS)]);
    });
    for (const [id, p] of pieces) {
        const { x, y } = faceAt(p.left.length ? p.left : p.going);
        if (!p.left.length && g.goingAt(Math.floor(x)) < 1) continue;
        const mood = p.block.color === 'quiet' ? 'asleep' : p.block.joined || glad.friends.has(id) ? 'happy' : 'awake';
        const met = g.phase === 'meet' && g.met.find(m => m.id === id);
        if (met) {
            // Their faces slide together into one.
            const t = Math.min(1, g.clock / (MEET * 0.75)), k = t * t * (3 - 2 * t);
            for (const part of met.parts) { const a = faceAt(part); add(a.x + (x - a.x) * k, a.y + (y - a.y) * k, id, { mood }); }
        } else add(x, y + p.fall, id, { mood });
    }
    const onShape = (cells, x, y, size, turn, n, more) => {
        const f = faceAt(cells), dx = (f.x - widthOf(cells) / 2) * size, dy = (f.y - heightOf(cells) / 2) * size;
        add(x + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn), n, { k: size, turn, ...more });
    };
    g.tray.forEach((t, slot) => {
        if (!t || (g.drag?.moved && g.drag.slot === slot)) return;
        const { x, y, turn, alpha } = g.waitingLook(slot), dial = g.dial(slot);
        onShape(turned(t.shape, t.turns), x, y, SMALL, turn, slot * 3 + 1, { alpha, slot, big: 1.3 });
        // Up at the dot, all the way round. The face itself is turned, so the look is turned back.
        const f = list.at(-1), dot = { x: dial.x + Math.sin(dial.turn) * DOT.far, y: dial.y - Math.cos(dial.turn) * DOT.far };
        const [a, b] = lookFrom(f.x, f.y, dot), cos = Math.cos(turn), sin = Math.sin(turn);
        f.look = [a * cos + b * sin, b * cos - a * sin];
    });
    if (hand) onShape(hand.cells, hand.x, hand.y, hand.size, 0, 2, { look: [0, 0], mood: glad.friends.size ? 'happy' : 'awake', hand: true });
    return list;
}
