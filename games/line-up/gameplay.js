// Line Up as it is played: swaps, falling tiles, chains and levels. No drawing and no page
// here, so the tests, the flat page and VR all run the same game. Places are in tiles.

import { COLS, ROWS, FULL, newSquares, newBoard, neighbors, swapped, findRuns, findMove, cellsToClear, lightSquares, allLit, refill } from './rules.js';
import { addWeeks } from '../../shared/puzzle/weeks.js';
import { picture } from './picture.js';

const SWAP = 0.16, HINT_AFTER = 5, HINT_FOR = 8;
const POKES = 3, WAVE = 1.4;
export const CLEAR = 0.2;
export const BAR = 0.55;             // room over the board for the progress bar, in tiles
const at = i => ({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5 });

export function createGame(fx) {
    const g = {
        level: 0, board: [], squares: [],
        tiles: [],            // one per place: how far it is drawn from home
        glow: [],             // the light in each square, as drawn
        phase: 'idle',        // idle, swap, back, clear, fall, done
        clock: 0, swap: null, clearing: [], chain: 0,
        sparks: [],           // light on its way to a square: { from, to, t, bend }
        wave: null,           // the shapes waving back: { kind, from, left }
        picked: -1, cursor: -1, tip: null, idle: 0, moves: 0,
        restartHint: 'The same level, with new shapes',
        picture,
        onChange() {}
    };
    addWeeks(g);
    let press = null, poked = { i: -1, times: 0 };

    const still = () => g.board.map(() => ({ dx: 0, dy: 0, v: 0, land: 0 }));

    // level counts every one you ever reached; the week and what is done in it pick the shape.
    function begin(level, saved) {
        g.level = level;
        if (!saved) g.startWeek();
        g.board = saved?.board || newBoard();
        g.squares = saved?.squares || newSquares(g.week, g.doneIn(g.week));
        g.tiles = still();
        if (!saved) g.tiles.forEach((t, i) => { t.dy = -ROWS - 1 - (ROWS - Math.floor(i / COLS)) * 0.25; });
        g.glow = g.squares.map(b => Math.max(0, b));
        g.phase = saved ? 'idle' : 'fall';
        g.sparks = []; g.clearing = []; g.picked = -1; g.tip = null; g.swap = null; g.idle = 0; g.chain = 0;
        press = null;
        fx.list = [];
        if (saved && allLit(g.squares)) finish();
        g.onChange();
    }

    function trySwap(a, b) {
        g.picked = -1; g.idle = 0; g.tip = null; g.wave = null;
        poked.i = -1;
        g.swap = { a, b, good: findRuns(swapped(g.board, a, b)).length > 0 };
        g.phase = 'swap'; g.clock = 0;
    }

    function clearRuns() {
        const runs = findRuns(g.board);
        if (!runs.length) return false;
        g.chain++;
        g.clearing = cellsToClear(g.board, runs);
        globalThis.KamekoSeason?.report('lineUp', { matches: runs.length, chain: g.chain });
        const { sparks } = lightSquares(g.squares, g.clearing);
        for (const i of g.clearing) fx.burst(at(i).x, at(i).y, g.board[i], 3);
        sparks.forEach((s, k) => g.sparks.push({ ...s, t: -k * 0.05, bend: (Math.random() - 0.5) * 3 }));
        if (g.chain > 2) {
            const { x, y } = at(g.clearing[Math.floor(g.clearing.length / 2)]);
            fx.word(`Chain of ${g.chain}!`, x, y);
        }
        g.phase = 'clear'; g.clock = 0;
        return true;
    }

    function settle() {
        if (clearRuns()) return;
        g.chain = 0;
        if (allLit(g.squares)) {
            finish();
            g.finishLevel();
            globalThis.KamekoSeason?.report('lineUp', { level: 1, reached: g.level + 1 });
        }
        else if (!findMove(g.board)) {
            g.board = newBoard();
            g.tiles = still();
            g.tiles.forEach(t => { t.dy = -ROWS - 1; });
            fx.word('Fresh shapes!', COLS / 2, ROWS / 2);
            g.phase = 'fall';
        } else { g.phase = 'idle'; g.idle = 0; }
        g.onChange();
    }
    function finish() {
        g.phase = 'done'; g.clock = 0; g.picked = -1; g.tip = null;
        fx.word('All lit!', COLS / 2, ROWS / 2, 0.9);
    }

    g.update = dt => {
        g.clock += dt;
        if (g.wave && (g.wave.left -= dt) <= 0) g.wave = null;
        const { tiles } = g;
        if (g.phase === 'swap' || g.phase === 'back') {
            const { a, b, good } = g.swap;
            const t = Math.min(1, g.clock / SWAP), ease = t * t * (3 - 2 * t), k = g.phase === 'swap' ? ease : 1 - ease;
            const dx = (at(b).x - at(a).x) * k, dy = (at(b).y - at(a).y) * k;
            Object.assign(tiles[a], { dx, dy });
            Object.assign(tiles[b], { dx: -dx, dy: -dy });
            if (t === 1) {
                if (g.phase === 'back') g.phase = 'idle';
                else if (!good) { g.phase = 'back'; g.clock = 0; }
                else {
                    g.board = swapped(g.board, a, b);
                    tiles[a].dx = tiles[a].dy = tiles[b].dx = tiles[b].dy = 0;
                    g.moves++; g.chain = 0;
                    clearRuns();
                    g.onChange();
                }
            }
        } else if (g.phase === 'clear' && g.clock > CLEAR) {
            const { board, falls } = refill(g.board, g.clearing);
            g.board = board;
            tiles.forEach((t, i) => { t.dx = 0; t.dy = -falls[i]; t.v = 0; });
            g.clearing = [];
            g.phase = 'fall';
        } else if (g.phase === 'fall') {
            let moving = false;
            for (const t of tiles) {
                if (t.dy >= 0) continue;
                t.v += 46 * dt; t.dy += t.v * dt;
                if (t.dy >= 0) { t.dy = 0; t.v = 0; t.land = 0.18; } else moving = true;
            }
            if (!moving) settle();
        } else if (g.phase === 'idle') {
            g.idle += dt;
            if (g.idle > HINT_AFTER && !g.tip && g.picked < 0) g.tip = findMove(g.board);
            // It rests for a while, so an open page isn't always moving.
            if (g.idle > HINT_AFTER + HINT_FOR) { g.tip = null; g.idle = -20; }
        }
        for (const t of g.tiles) t.land = Math.max(0, t.land - dt);
        for (const s of g.sparks) {
            s.t += dt / 0.75;
            if (s.t >= 1) fx.burst(at(s.to).x, at(s.to).y, 'bright', 3);
        }
        g.sparks = g.sparks.filter(s => s.t < 1);
        // A square shows its light once the spark bringing it has landed.
        const shown = [...g.squares];
        for (const s of g.sparks) shown[s.to]--;
        g.glow = g.glow.map((v, i) => (g.squares[i] < 0 ? 0 : v + (shown[i] - v) * Math.min(1, dt * 9)));
    };
    // Whether anything on the board is moving.
    g.busy = () => (g.phase === 'done' ? g.clock < 3 : g.phase !== 'idle' || Math.abs(g.idle) < 1 || !!g.tip) || g.sparks.length > 0 || !!g.wave;

    const placeOf = p => {
        const c = Math.floor(p.x), r = Math.floor(p.y);
        return c >= 0 && r >= 0 && c < COLS && r < ROWS ? r * COLS + c : -1;
    };
    function pick(i) {
        g.tip = null; g.idle = 0;
        if (g.picked >= 0 && neighbors(g.picked, i)) { trySwap(g.picked, i); return 'swapped'; }
        if (g.picked === i) return 'again';
        g.picked = i;
        return 'picked';
    }
    // A surprise nobody is told about: tap one shape three times and all its twins wave.
    function poke(i) {
        poked = { i, times: poked.i === i ? poked.times + 1 : 1 };
        if (poked.times % POKES) return;
        g.wave = { kind: g.board[i], from: i, left: WAVE };
        globalThis.KamekoFinds?.found('lineUp-twins');
    }
    // How far a shape is tilted by that. The nearest ones start first.
    g.waving = i => {
        if (g.wave?.kind !== g.board[i]) return 0;
        const a = at(i), b = at(g.wave.from), t = WAVE - g.wave.left - Math.hypot(a.x - b.x, a.y - b.y) * 0.06;
        return t > 0 && t < 0.8 ? Math.sin(t / 0.8 * 4 * Math.PI) * 0.4 * (1 - t / 0.8) : 0;
    };
    g.press = p => {
        const i = placeOf(p);
        if (g.phase !== 'idle' || i < 0) return;
        g.cursor = -1;
        press = { i, x: p.x, y: p.y, did: pick(i) };
        poke(i);
    };
    g.move = p => {
        if (!press || press.did === 'swapped' || g.phase !== 'idle') return;
        const dx = p.x - press.x, dy = p.y - press.y;
        // A headset's ray and a mouse drift while they press, so they have to go further than a finger.
        if (Math.max(Math.abs(dx), Math.abs(dy)) < (p.touch ? 0.35 : 0.55)) return;
        press.did = 'swapped';
        const to = press.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * COLS);
        if (to >= 0 && to < g.board.length && neighbors(press.i, to)) trySwap(press.i, to);
    };
    g.lift = () => {
        if (press?.did === 'again') g.picked = -1;
        press = null; g.idle = 0;
    };
    g.cancel = () => { press = null; g.picked = -1; };

    const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    g.key = key => {
        const step = STEPS[key];
        if (!step && key !== ' ' && key !== 'Enter') return false;
        if (g.phase === 'done') { if (!step) g.goNext(); return true; }
        if (g.cursor < 0) { g.cursor = g.picked >= 0 ? g.picked : Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2); return true; }
        if (!step) { if (g.phase === 'idle' && pick(g.cursor) === 'again') g.picked = -1; return true; }
        const c = Math.max(0, Math.min(COLS - 1, g.cursor % COLS + step[0]));
        const r = Math.max(0, Math.min(ROWS - 1, Math.floor(g.cursor / COLS) + step[1]));
        // With a shape picked up, an arrow swaps it that way.
        const to = r * COLS + c, from = g.picked;
        g.cursor = to;
        if (from >= 0 && g.phase === 'idle' && neighbors(from, to)) trySwap(from, to);
        return true;
    };

    g.layout = (w, h) => {
        const size = Math.min((w - 16) / COLS, (h - 12) / (ROWS + BAR), 96);
        return { size, x: (w - size * COLS) / 2, y: (h - size * (ROWS + BAR)) / 2 + BAR * size };
    };
    g.load = (saved, records) => {
        g.moves = saved?.moves || 0;
        const reached = (records?.lineUp_level || 1) - 1, level = Math.max(saved?.level || 0, reached);
        const good = saved?.level === level && saved?.board?.length === COLS * ROWS && saved.squares?.length === COLS * ROWS;
        g.startWeek();
        // A new week brings its own shape. What lay on the board stays, and saves from before weeks go on.
        if (good && (saved.week ?? g.week) !== g.week) {
            const squares = newSquares(g.week, g.doneIn(g.week));
            begin(allLit(saved.squares) ? level + 1 : level, { ...saved, squares });
        } else begin(level, good ? saved : null);
        g.greet();
        g.onChange();
    };
    g.save = () => ({ level: g.level, board: g.board, squares: g.squares, moves: g.moves, week: g.week });
    g.records = () => ({ lineUp_level: g.level + 1 });
    g.restart = () => begin(g.level);
    g.goNext = () => { if (g.phase === 'done') begin(g.level + 1); };
    // How much of the level's light is in, 0 to 1. It follows the squares as they are drawn.
    g.progress = () => g.glow.reduce((sum, v) => sum + v, 0) / (FULL * g.squares.filter(s => s >= 0).length);
    const left = () => { const n = g.squares.filter(s => s >= 0 && s < FULL).length; return `${n} square${n === 1 ? '' : 's'} to go`; };
    g.status = () => `Level ${g.level + 1}`;
    g.next = () => (g.phase === 'done' ? 'Next level' : '');
    g.hint = () => (g.greeting ? g.greeting : g.moves < 3 ? 'Swap two neighbors to line up three. The squares under them light up.'
        : g.moves < 7 ? 'Spare matches send a spark to a square that still needs it.' : left());
    return g;
}
