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
// The color of each, no two alike. The mirrored pairs are far apart.
const TONES = [0, 10, 9, 5, 2, 3, 8, 4, 1, 7];
export const toneOf = shape => TONES[shape];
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

// How well a shape sits in a space: the share of its outside that touches something, plus the rows and columns it fills.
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
    for (let c = col; c < col + widthOf(cells); c++) {
        let full = true;
        for (let r = 0; r < ROWS; r++) if (!board[at(c, r)] && !mine.has(at(c, r))) full = false;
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
export const RISE = 3, LOW = 30;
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
const FOND = 4;
export function offer(board, others, random = Math.random) {
    // Colors already on the board come more often, so there is something to join.
    const here = new Set(board.map(b => b?.color));
    const pick = list => {
        const odds = list.flatMap(x => (here.has(toneOf(x.shape)) ? Array(FOND).fill(x) : [x]));
        return odds[Math.floor(random() * odds.length)];
    };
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
/** What is full: rows from side to side, and columns from the bottom to the top. */
export function fullLines(board) {
    const rows = [], cols = [];
    for (let r = 0; r < ROWS; r++) if (board.slice(at(0, r), at(0, r + 1)).every(Boolean)) rows.push(r);
    for (let c = 0; c < COLS; c++) if (board.every((b, i) => b || i % COLS !== c)) cols.push(c);
    return { rows, cols };
}
const SIDES = i => [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS];
/**
 * Pieces of one color that touch become one: { board, met }, met with the id of each new one and
 * the pieces it is made of, as [column, row] blocks. The gray ones never join.
 */
export function join(board) {
    const seen = new Set(), met = [], next = [...board];
    board.forEach((block, start) => {
        if (!block || block.color === RISING || seen.has(start)) return;
        const group = [start], parts = new Map();
        seen.add(start);
        for (const i of group) {
            const { id } = board[i];
            if (!parts.has(id)) parts.set(id, []);
            parts.get(id).push([i % COLS, Math.floor(i / COLS)]);
            for (const j of SIDES(i)) if (board[j]?.color === block.color && !seen.has(j)) { seen.add(j); group.push(j); }
        }
        if (parts.size < 2) return;
        const one = { id: Math.max(...parts.keys()), color: block.color, joined: true };
        for (const i of group) next[i] = one;
        met.push({ id: one.id, parts: [...parts.values()] });
    });
    return { board: next, met };
}
/** What goes with these rows and columns: every block in them, and all of any joined piece they touch. */
export function goesWith(board, { rows = [], cols = [] }) {
    const inLine = i => rows.includes(Math.floor(i / COLS)) || cols.includes(i % COLS);
    const whole = new Set(board.filter((b, i) => b?.joined && inLine(i)).map(b => b.id));
    return board.flatMap((b, i) => (b && (inLine(i) || whole.has(b.id)) ? [i] : []));
}
export const without = (board, cells) => { const gone = new Set(cells); return board.map((b, i) => (gone.has(i) ? null : b)); };

// Once a row or a column has cleared, everything comes loose. What's left of each shape falls in one piece
// until something holds it up.
export function settleBlocks(board, nextId) {
    const chunkOf = Array(board.length).fill(-1), chunks = [];
    board.forEach((block, start) => {
        if (!block || chunkOf[start] >= 0) return;
        const chunk = [], look = [start];
        chunkOf[start] = chunks.length;
        while (look.length) {
            const i = look.pop();
            chunk.push(i);
            for (const j of SIDES(i)) {
                if (board[j]?.id === block.id && chunkOf[j] < 0) { chunkOf[j] = chunks.length; look.push(j); }
            }
        }
        // A shape cut in two becomes two shapes.
        chunks.push({ cells: chunk, fall: 0, block: { ...block, id: nextId++ } });
    });
    for (;;) {
        const held = new Set();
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

// A week's levels: rows and columns to clear, or two at once, which takes a little planning.
const ROWS_TO_CLEAR = [8, 12, 14, 18, 20, 24, 30];
export function goalFor(week, n) {
    const random = dice(week, n);
    // About two of the seven are pairs, never the first.
    if (n && random() < 0.4) {
        const need = 2 + Math.floor(random() * 3);
        return { kind: 'pairs', need, say: left => `Clear 2 at once · ${left} to go` };
    }
    const need = ROWS_TO_CLEAR[n < ROWS_TO_CLEAR.length ? n : Math.floor(random() * ROWS_TO_CLEAR.length)];
    return { kind: 'rows', need, say: left => `Fill ${left} more row${left === 1 ? ' or column' : 's or columns'}` };
}
