// Block Fall's rules, with nothing about the screen in them.

import { dice } from '../../shared/puzzle/weeks.js';

export const COLS = 8, ROWS = 10;
// Each shape is a list of [column, row] blocks.
export const SHAPES = [
    [[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [0, 1], [1, 1], [2, 1]], [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]
];
const RISING = 'quiet'; // one calm color, so your own shapes stand out
export const ROOM = 3; // rows cleared when nothing fits

const SNAP = 1.8; // how far, in blocks, a shape will jump to find an open space

export const newBoard = () => Array(COLS * ROWS).fill(null);
export const at = (c, r) => r * COLS + c;

export function turned(shape, turns) {
    let cells = SHAPES[shape];
    for (let i = 0; i < turns % 4; i++) {
        const tall = Math.max(...cells.map(([, y]) => y));
        cells = cells.map(([x, y]) => [tall - y, x]);
    }
    return cells;
}
/** Whether a turn changes a shape: true for all but the square. */
export const turns = shape => JSON.stringify(turned(shape, 1).sort()) !== JSON.stringify([...SHAPES[shape]].sort());
export const widthOf = cells => Math.max(...cells.map(([x]) => x)) + 1;
export const heightOf = cells => Math.max(...cells.map(([, y]) => y)) + 1;

export const free = (board, cells, col, row) => cells.every(([x, y]) =>
    col + x >= 0 && col + x < COLS && row + y >= 0 && row + y < ROWS && !board[at(col + x, row + y)]);

export function* spots(board, shape) {
    for (let turns = 0; turns < 4; turns++) {
        const cells = turned(shape, turns);
        for (let row = 0; row <= ROWS - heightOf(cells); row++) {
            for (let col = 0; col <= COLS - widthOf(cells); col++) if (free(board, cells, col, row)) yield { cells, turns, col, row };
        }
    }
}
export const fitsSomewhere = (board, shape) => !spots(board, shape).next().done;

// The open space closest to where the shape is held, or null if none is near.
export function nearest(board, cells, col, row) {
    let best = null, reach = SNAP;
    for (let r = 0; r <= ROWS - heightOf(cells); r++) {
        for (let c = 0; c <= COLS - widthOf(cells); c++) {
            const far = Math.hypot(c - col, r - row);
            if (far < reach && free(board, cells, c, r)) { reach = far; best = { col: c, row: r }; }
        }
    }
    return best;
}

// How well a shape sits in a space: the share of its outside that touches something, plus rows filled.
export function rate(board, { cells, col, row }) {
    let touching = 0, sides = 0;
    const mine = new Set(cells.map(([x, y]) => at(col + x, row + y)));
    for (const [x, y] of cells) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const c = col + x + dx, r = row + y + dy, wall = c < 0 || r < 0 || c >= COLS || r >= ROWS;
            if (!wall && mine.has(at(c, r))) continue;
            sides++;
            if (wall || board[at(c, r)]) touching++;
        }
    }
    let filled = 0;
    for (let r = row; r < row + heightOf(cells); r++) {
        let full = true;
        for (let c = 0; c < COLS; c++) if (!board[at(c, r)] && !mine.has(at(c, r))) full = false;
        if (full) filled++;
    }
    return { snug: touching / sides, filled, score: touching / sides + filled };
}
export function bestSpot(board, shape) {
    let best = null;
    for (const spot of spots(board, shape)) {
        const { score } = rate(board, spot);
        if (!best || score > best.score) best = { ...spot, score };
    }
    return best;
}

// When the board gets empty, three rows come up from below, with gaps cut to the outline of
// real shapes, so there is always something to fit into.
export const RISE = 3, LOW = 24;
export const canRise = board => board.filter(Boolean).length < LOW && !board.slice(0, COLS * RISE).some(Boolean);
export function risen(board, nextId, random = Math.random) {
    const pick = n => Math.floor(random() * n);
    const next = [...board.slice(COLS * RISE), ...Array(COLS * RISE).fill(null)];
    const gaps = new Set();
    const everyRowOpen = () => new Set([...gaps].map(i => Math.floor(i / COLS))).size === RISE;
    for (let side = 0; side < 4 || !everyRowOpen(); side++) {
        let cells;
        do cells = turned(pick(SHAPES.length), pick(4)); while (heightOf(cells) > RISE || widthOf(cells) > COLS / 2);
        const left = side % 2 * COLS / 2 + pick(COLS / 2 - widthOf(cells) + 1), top = pick(RISE - heightOf(cells) + 1);
        cells.forEach(([x, y]) => gaps.add(at(left + x, ROWS - RISE + top + y)));
    }
    for (let r = ROWS - RISE; r < ROWS; r++) {
        let block = null;
        for (let c = 0; c < COLS; c++) {
            if (gaps.has(at(c, r))) { block = null; continue; }
            block ??= { id: nextId++, color: RISING };
            next[at(c, r)] = block;
        }
    }
    return { board: next, nextId };
}

// A new shape is chosen by looking at the board, and only ever to help: one of the three always
// has the best kind of place to go, and the others are any shapes that fit.
export const GOOD = .75;
export function offer(board, others, random = Math.random) {
    const pick = list => list[Math.floor(random() * list.length)];
    const all = SHAPES.map((_, shape) => ({ shape, best: bestSpot(board, shape) })).filter(x => x.best);
    if (!all.length) return { shape: Math.floor(random() * SHAPES.length), turns: 0 };
    if (others.some(o => all.some(x => x.shape === o && x.best.score >= GOOD))) {
        return { shape: pick(all).shape, turns: Math.floor(random() * 4) };
    }
    const top = Math.max(...all.map(x => x.best.score));
    const helper = pick(all.filter(x => x.best.score >= Math.min(GOOD, top * .9)));
    return { shape: helper.shape, turns: helper.best.turns };
}
export function place(board, cells, col, row, id, color) {
    const next = [...board];
    for (const [x, y] of cells) next[at(col + x, row + y)] = { id, color };
    return next;
}
export function fullRows(board) {
    const rows = [];
    for (let r = 0; r < ROWS; r++) if (board.slice(at(0, r), at(0, r + 1)).every(Boolean)) rows.push(r);
    return rows;
}
export const without = (board, rows) => board.map((b, i) => (rows.includes(Math.floor(i / COLS)) ? null : b));

// Everything above a cleared row comes loose. What's left of each shape falls in one piece until
// something holds it up. Shapes below the row stay where they were put.
export function settleBlocks(board, nextId, clearedRow = ROWS) {
    const chunkOf = Array(board.length).fill(-1), chunks = [];
    board.forEach((block, start) => {
        if (!block || chunkOf[start] >= 0) return;
        const chunk = [], look = [start];
        chunkOf[start] = chunks.length;
        while (look.length) {
            const i = look.pop();
            chunk.push(i);
            for (const j of [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS]) {
                if (board[j]?.id === block.id && chunkOf[j] < 0) { chunkOf[j] = chunks.length; look.push(j); }
            }
        }
        // A shape cut in two becomes two shapes.
        chunks.push({ cells: chunk, fall: 0, block: { id: nextId++, color: block.color } });
    });
    for (;;) {
        const held = new Set();
        chunks.forEach((k, n) => { if (Math.floor(k.cells[0] / COLS) > clearedRow) held.add(n); });
        const taken = new Map();
        chunks.forEach((k, n) => k.cells.forEach(i => taken.set(i + k.fall * COLS, n)));
        for (let grew = true; grew;) {
            grew = false;
            chunks.forEach((k, n) => {
                if (held.has(n)) return;
                const rests = k.cells.some(i => {
                    const under = i + (k.fall + 1) * COLS;
                    return under >= COLS * ROWS || (taken.get(under) !== n && held.has(taken.get(under)));
                });
                if (rests) { held.add(n); grew = true; }
            });
        }
        if (held.size === chunks.length) break;
        chunks.forEach((k, n) => { if (!held.has(n)) k.fall++; });
    }
    const next = newBoard(), falls = Array(board.length).fill(0);
    for (const k of chunks) for (const i of k.cells) { next[i + k.fall * COLS] = k.block; falls[i + k.fall * COLS] = k.fall; }
    return { board: next, falls, nextId };
}

// A week's levels: rows to clear, or two rows at once, which takes a little planning.
const ROWS_TO_CLEAR = [8, 12, 14, 18, 20, 24, 30];
export function goalFor(week, n) {
    const random = dice(week, n);
    // About two of the seven are pairs, never the first.
    if (n && random() < 0.4) {
        const need = 2 + Math.floor(random() * 3);
        return { kind: 'pairs', need, say: left => `Clear 2 rows at once · ${left} to go` };
    }
    const need = ROWS_TO_CLEAR[n < ROWS_TO_CLEAR.length ? n : Math.floor(random() * ROWS_TO_CLEAR.length)];
    return { kind: 'rows', need, say: left => `Clear ${left} more row${left === 1 ? '' : 's'}` };
}
