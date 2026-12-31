// Line Up's rules, with nothing about the screen in them.

import { dice } from '../../shared/puzzle/weeks.js';

export const COLS = 7, ROWS = 8, KINDS = 5, FULL = 3;
const at = (c, r) => r * COLS + c;

// '#' is a square to pop, '.' is empty floor. The board on top is always full.
// These are the first week's; later weeks grow their own.
export const LEVELS = [
    ['.......', '..###..', '.#####.', '.#####.', '.#####.', '.#####.', '..###..', '.......'],
    ['.......', '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'],
    ['##...##', '###.###', '.#####.', '..###..', '..###..', '.#####.', '###.###', '##...##'],
    ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'],
    ['...#...', '..###..', '.#####.', '#######', '#######', '...#...', '..###..', '.#####.'],
    ['#.#.#.#', '#######', '.#####.', '#######', '#######', '.#####.', '#######', '#.#.#.#'],
    ['#######', '#######', '#######', '#######', '#######', '#######', '#######', '#######']
];
const SIZES = [24, 28, 32, 36, 40, 46, 56];
// How many of a level's squares are double, nearest the middle first: none in a week's first level.
const DOUBLES = [0, 0.4, 0.6, 0.8, 0.9, 1, 1];

// A square is how many pops it has behind it: FULL and it is gone. A plain one starts one short of
// that, a double one two. (Saves from when each took three lights hold the same numbers.)
export const PLAIN = FULL - 1, DOUBLE = FULL - 2;
export const popsLeft = squares => squares.reduce((n, s) => n + (s < 0 ? 0 : FULL - s), 0);

// A level's squares, the same on every device, -1 for floor.
export function newSquares(week, n) {
    const open = shapeOf(week, n).flatMap((s, i) => (s < 0 ? [] : [i])), out = Array(COLS * ROWS).fill(-1);
    const far = i => Math.hypot(i % COLS - (COLS - 1) / 2, Math.floor(i / COLS) - (ROWS - 1) / 2);
    // Squares equally far go together, so both halves of a shape always match.
    const reach = open.map(far).sort((a, b) => a - b)[Math.round(open.length * DOUBLES[n % DOUBLES.length]) - 1] ?? -1;
    for (const i of open) out[i] = far(i) <= reach + 1e-9 ? DOUBLE : PLAIN;
    return out;
}
// 0 where there is a square. A shape grows from the
// middle, always the same left and right, and often top and bottom too.
function shapeOf(week, n) {
    if (week === 0 && n < LEVELS.length) return [...LEVELS[n].join('')].map(ch => (ch === '#' ? 0 : -1));
    const random = dice(week, n), mirrored = random() < 0.6, size = n < SIZES.length ? SIZES[n] : SIZES[Math.floor(random() * SIZES.length)];
    const squares = Array(COLS * ROWS).fill(-1), edge = [];
    let count = 0;
    const reach = (c, r) => { if (c >= 0 && c < COLS && r >= 0 && r < ROWS && squares[at(c, r)] < 0) edge.push([c, r]); };
    const add = (c, r) => {
        for (const [x, y] of [[c, r], [COLS - 1 - c, r], ...(mirrored ? [[c, ROWS - 1 - r], [COLS - 1 - c, ROWS - 1 - r]] : [])]) {
            if (!squares[at(x, y)]) continue;
            squares[at(x, y)] = 0;
            count++;
            reach(x + 1, y); reach(x - 1, y); reach(x, y + 1); reach(x, y - 1);
        }
    };
    add(3, 3); add(3, 4);
    while (count < size) add(...edge.splice(Math.floor(random() * edge.length), 1)[0]);
    return squares;
}

// What the shapes left on the board make of themselves when a level is done: three rings around
// a star, different for every level. from is the place a shape comes from, or -1 if there was none left.
export function bloomFor(level, board) {
    const random = dice(level, 900), pick = n => Math.floor(random() * n);
    const petals = 6 + pick(3), kinds = [0, 1, 2, 3, 4], rings = [];
    // The outer ring is even, or every other one is small and tucked in between the petals.
    const tucked = pick(3) > 0;
    const used = new Set();
    for (const [ring, r, count, size] of [[0, 1.13, petals, 0.33], [1, 2, petals, 0.5], [2, 2.88, petals * 2, 0.36]]) {
        const kind = kinds.splice(pick(kinds.length), 1)[0];
        for (let k = 0; k < count; k++) {
            const from = board.findIndex((b, i) => b === kind && !used.has(i));
            used.add(from);
            const small = ring === 2 && tucked && k % 2 === 0;
            rings.push({ from, kind, ring, a: (k + (ring === 1 || (ring === 2 && !tucked) ? 0.5 : 0)) / count * 2 * Math.PI, r: small ? r - 0.2 : r, size: small ? size * 0.7 : size });
        }
    }
    return rings;
}

// Every new tile is an even pick of the five. It never looks at the board.
const pickKind = (random = Math.random) => Math.floor(random() * KINDS);

export function findRuns(board) {
    const runs = [];
    const scan = (outer, inner, cell) => {
        for (let o = 0; o < outer; o++) {
            for (let i = 0; i < inner;) {
                const kind = board[cell(o, i)];
                let end = i + 1;
                while (end < inner && board[cell(o, end)] === kind) end++;
                if (end - i >= 3) runs.push({ kind, cells: Array.from({ length: end - i }, (_, k) => cell(o, i + k)), row: cell(0, 1) === 1 });
                i = end;
            }
        }
    };
    scan(ROWS, COLS, (r, c) => at(c, r));
    scan(COLS, ROWS, (c, r) => at(c, r));
    return runs;
}

export const neighbors = (a, b) => {
    const dc = Math.abs(a % COLS - b % COLS), dr = Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
    return dc + dr === 1;
};
export const swapped = (board, a, b) => { const next = [...board]; [next[a], next[b]] = [next[b], next[a]]; return next; };

export function findMove(board) {
    let best = null;
    for (let i = 0; i < board.length; i++) {
        for (const j of [i + 1, i + COLS]) {
            if (j >= board.length || !neighbors(i, j)) continue;
            const size = findRuns(swapped(board, i, j)).reduce((n, run) => n + run.cells.length, 0);
            if (size && (!best || size > best.size)) best = { a: i, b: j, size };
        }
    }
    return best;
}

export function newBoard(random = Math.random) {
    for (;;) {
        const board = [];
        for (let i = 0; i < COLS * ROWS; i++) {
            const c = i % COLS;
            let kind;
            do kind = pickKind(random);
            while ((c > 1 && board[i - 1] === kind && board[i - 2] === kind) ||
                          (i >= COLS * 2 && board[i - COLS] === kind && board[i - COLS * 2] === kind));
            board.push(kind);
        }
        if (findMove(board)) return board;
    }
}

// What a set of runs clears: four in a line takes the whole line, five takes every one of its kind.
export function cellsToClear(board, runs) {
    const out = new Set();
    for (const run of runs) {
        run.cells.forEach(i => out.add(i));
        if (run.cells.length >= 5) board.forEach((kind, i) => { if (kind === run.kind) out.add(i); });
        else if (run.cells.length === 4) {
            for (let i = 0; i < board.length; i++) {
                if (run.row ? Math.floor(i / COLS) === Math.floor(run.cells[0] / COLS) : i % COLS === run.cells[0] % COLS) out.add(i);
            }
        }
    }
    return [...out];
}

// Each cleared tile pops the square under it. Where there is none (any more), the shape flies to
// the nearest square left and pops that, so no match is ever wasted.
export function popSquares(squares, cells) {
    const popped = [], sparks = [];
    const spare = [];
    for (const i of cells) {
        if (squares[i] >= 0 && squares[i] < FULL) { squares[i]++; popped.push(i); } else spare.push(i);
    }
    for (const from of spare) {
        const open = squares.map((b, i) => i).filter(i => squares[i] >= 0 && squares[i] < FULL);
        if (!open.length) break;
        const far = i => Math.hypot(i % COLS - from % COLS, Math.floor(i / COLS) - Math.floor(from / COLS));
        const to = open.reduce((best, i) => (far(i) < far(best) ? i : best));
        squares[to]++;
        sparks.push({ from, to });
    }
    return { popped, sparks };
}
export const allGone = squares => squares.every(b => b < 0 || b >= FULL);

// Drops what's left down each column and says how far each tile fell.
export function refill(board, cleared, random = Math.random) {
    const gone = new Set(cleared), next = Array(board.length), falls = Array(board.length).fill(0);
    for (let c = 0; c < COLS; c++) {
        let to = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
            if (gone.has(at(c, r))) continue;
            next[at(c, to)] = board[at(c, r)];
            falls[at(c, to)] = to - r;
            to--;
        }
        for (let r = to; r >= 0; r--) { next[at(c, r)] = pickKind(random); falls[at(c, r)] = to + 1; }
    }
    return { board: next, falls };
}
