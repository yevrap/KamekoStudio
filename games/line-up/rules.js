// Line Up's rules, with nothing about the screen in them.

export const COLS = 7, ROWS = 8, KINDS = 5, FULL = 3;
const at = (c, r) => r * COLS + c;

// '#' is a square to light, '.' is empty floor. The board on top is always full.
export const LEVELS = [
    ['.......', '..###..', '.#####.', '.#####.', '.#####.', '.#####.', '..###..', '.......'],
    ['.......', '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'],
    ['##...##', '###.###', '.#####.', '..###..', '..###..', '.#####.', '###.###', '##...##'],
    ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'],
    ['...#...', '..###..', '.#####.', '#######', '#######', '...#...', '..###..', '.#####.'],
    ['#.#.#.#', '#######', '.#####.', '#######', '#######', '.#####.', '#######', '#.#.#.#'],
    ['#######', '#######', '#######', '#######', '#######', '#######', '#######', '#######']
];
export const newSquares = n => [...LEVELS[n % LEVELS.length].join('')].map(ch => (ch === '#' ? 0 : -1));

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

// Each cleared tile lights the square under it. Where that square is done or there is none, a
// spark carries the light to a square that still needs it, so no match is ever wasted.
export function lightSquares(squares, cells, random = Math.random) {
    const lit = [], sparks = [];
    const spare = [];
    for (const i of cells) {
        if (squares[i] >= 0 && squares[i] < FULL) { squares[i]++; lit.push(i); } else spare.push(i);
    }
    for (const from of spare) {
        const open = squares.map((b, i) => i).filter(i => squares[i] >= 0 && squares[i] < FULL);
        if (!open.length) break;
        const to = open[Math.floor(random() * open.length)];
        squares[to]++;
        sparks.push({ from, to });
    }
    return { lit, sparks };
}
export const allLit = squares => squares.every(b => b < 0 || b >= FULL);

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
