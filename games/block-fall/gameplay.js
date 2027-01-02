// Block Fall as it is played: the three shapes on offer, the one in hand, full rows and
// columns, and what falls after them. No drawing and no page here, so the tests, the flat page and VR all run
// the same game. Places are in blocks.

import { addGoals } from '../../shared/puzzle/weeks.js';
import { BAR } from '../../shared/puzzle/bar.js';
import { goalFor, COLS, ROWS, SHAPES, ROOM, RISE, toneOf, join, goesWith, newBoard, at, turned, widthOf, heightOf, free, fitsSomewhere, nearest, rate, canRise, risen, offer, place, fullLines, without, settleBlocks } from './rules.js';

export const TRAY = 3.1;           // room for the shapes on offer, in blocks
export const SMALL = 0.6;           // how big they are while they wait
export const DIAL = 1.26;           // the turntable under each
export const DOT = { far: DIAL - 0.16, r: 0.065 }; // on its rim, showing which way it stands
export const MEET = 0.3;            // seconds two of a color take to join
const SET = 0.13, SWEEP = 0.02, GO = 0.18; // putting down, from one block to the next, and one block going

export function createGame(fx) {
    const g = {
        board: [], tray: [null, null, null], // { shape, turns, pop, spin }
        lines: 0, drops: 0, nextId: 1,
        hasTurned: false, here: 0,           // whether you ever turned a shape, and drops since the page opened
        topped: 0,                           // columns you filled to the top
        joined: 0, met: [],                  // how often colors joined, and the ones doing it now
        time: 0,
        offset: Array(COLS * ROWS).fill(0),  // how far each block is drawn from home
        speed: Array(COLS * ROWS).fill(0),
        phase: 'idle',                       // idle, set, meet, fall, clear, rise
        clock: 0, chain: 0, quiet: 0,
        clearing: new Map(),                 // the blocks that are going, and how many go before each
        justSet: null,                       // the shape put down last, while it bounces into place
        drag: null, waiting: null, keys: null,
        wide: false,                         // the shapes wait beside the board, not below it
        restartHint: 'A new board. What you cleared stays counted',
        onChange() {}
    };
    addGoals(g, 2, goalFor, words => {
        globalThis.KamekoSeason?.report('blockFall', { level: 1 });
        fx.word(words, COLS / 2, ROWS * 0.3, 0.9);
    });

    g.slot = n => (g.wide ? { x: COLS + 2.1, y: ROWS * (n + 0.5) / 3 } : { x: COLS * (n + 0.5) / 3, y: ROWS + 1.55 });
    // The turntable each shape stands on: how far it is turned, and whether an arrow round it
    // shows what a tap does. Until you turned one, that arrow goes from one to the next.
    g.dial = n => {
        const t = g.tray[n];
        return { ...g.slot(n), turn: t ? t.turns * Math.PI / 2 + t.spin : 0, arrow: Boolean(t) && !g.hasTurned && Math.floor(g.time / 1.6) % 3 === n && !g.drag?.moved };
    };
    const cellsOf = t => turned(t.shape, t.turns);

    // Fills the empty places, once the board has settled.
    function refill() {
        g.tray.forEach((t, n) => {
            if (!t) g.tray[n] = { ...offer(g.board, g.tray.filter(Boolean).map(o => o.shape)), pop: 0, spin: 0 };
        });
    }

    // Where the shape in hand would go: the open space nearest to it.
    g.aimed = () => {
        const { drag, keys } = g, slot = keys ? keys.slot : drag?.moved ? drag.slot : -1;
        if (slot < 0 || !g.tray[slot]) return null;
        const cells = cellsOf(g.tray[slot]);
        let col, row;
        if (keys) ({ col, row } = keys);
        else {
            col = drag.x - widthOf(cells) / 2;
            row = drag.y - drag.lift - heightOf(cells) / 2;
            // Still over by the other shapes: letting go here puts it back.
            if (g.wide ? col > COLS - widthOf(cells) + 0.8 : row > ROWS - heightOf(cells) + 0.5) return null;
        }
        const spot = nearest(g.board, cells, col, row);
        return spot && { slot, cells, ...spot };
    };

    const middle = cells => ({ x: cells.reduce((s, [x]) => s + x + 0.5, 0) / cells.length, y: cells.reduce((s, [, y]) => s + y + 0.5, 0) / cells.length });
    // What letting go now would do: the blocks that would go, and the pieces that would join in.
    let seen = '', ahead = { cells: [], friends: new Set() };
    g.preview = () => {
        const target = g.aimed(), key = target ? `${target.slot} ${g.tray[target.slot].turns} ${target.col} ${target.row} ${g.nextId} ${g.phase}` : '';
        if (key === seen) return ahead;
        seen = key;
        ahead = { cells: [], friends: new Set() };
        if (!target) return ahead;
        const next = place(g.board, target.cells, target.col, target.row, g.nextId, toneOf(g.tray[target.slot].shape)), { board } = join(next);
        const mine = board[at(target.col + target.cells[0][0], target.row + target.cells[0][1])];
        if (mine.joined) next.forEach((b, i) => { if (b && b.id !== g.nextId && board[i] === mine) ahead.friends.add(b.id); });
        ahead.cells = goesWith(board, fullLines(board));
        return ahead;
    };

    function put({ slot, col, row, cells }) {
        if (!free(g.board, cells, col, row)) return;
        const tone = toneOf(g.tray[slot].shape), id = g.nextId++;
        const fit = rate(g.board, { cells, col, row });
        g.board = place(g.board, cells, col, row, id, tone);
        g.justSet = { id, x: col + widthOf(cells) / 2, y: row + heightOf(cells) / 2 };
        g.tray[slot] = null;
        g.drops++; g.here++; g.chain = 0; g.quiet = 0;
        for (const [x, y] of cells) fx.burst(col + x + 0.5, row + y + 0.9, tone, 2, 2.5);
        if (!fit.filled && fit.snug >= 0.85) fx.word('Snug!', g.justSet.x, row + 0.2);
        g.phase = 'set'; g.clock = 0;
        g.onChange();
    }

    function settle() {
        const { board, met } = join(g.board);
        if (met.length) {
            // Two of a color found each other. They join first, so a full row takes all of both.
            Object.assign(g, { board, met, joined: g.joined + met.length, phase: 'meet', clock: 0 });
            for (const m of met) { const c = middle(m.parts.flat()); fx.burst(c.x, c.y, 'bright', 9, 4); }
            g.onChange();
            return;
        }
        const full = fullLines(g.board), { rows, cols } = full, many = rows.length + cols.length;
        if (many) {
            g.chain++;
            g.lines += many;
            g.topped += cols.length;
            g.onChange();                    // saved first: the medal reads the saved count
            globalThis.KamekoSeason?.report('blockFall', { rows: many, chain: g.chain });
            clear(full);
            if (g.goal.kind === 'rows') g.count('rows', many);
            else if (many > 1) g.count('pairs');
            if (g.chain > 1) fx.word(`Chain of ${g.chain}!`, COLS / 2, (rows[0] ?? ROWS / 2) + 0.5);
            else if (rows.length && cols.length) fx.word('Both ways!', COLS / 2, rows[0] + 0.5);
        } else if (canRise(g.board)) {
            let by = 0;
            for (; canRise(g.board); by += RISE) Object.assign(g, risen(g.board, g.nextId));
            g.offset.fill(by);
            g.phase = 'rise';
            return;
        } else {
            refill();
            if (!g.tray.some(t => fitsSomewhere(g.board, t.shape))) {
                clear({ rows: Array.from({ length: ROOM }, (_, i) => ROWS - 1 - i), cols: [] });
                fx.word('Making room', COLS / 2, ROWS / 2);
            } else {
                g.phase = 'idle';
                const next = g.waiting, spot = next && nearest(g.board, next.cells, next.col, next.row);
                g.waiting = null;
                if (spot) { put({ ...next, ...spot }); return; }
            }
        }
        g.onChange();
    }
    // A row goes from left to right, a column from the bottom up and out at the top.
    function clear({ rows, cols }) {
        const turn = i => {
            const c = i % COLS, r = Math.floor(i / COLS), up = ROWS - 1 - r;
            if (!rows.includes(r) && !cols.includes(c)) return rows.length ? c : up; // the rest of a joined one
            return Math.min(rows.includes(r) ? c : ROWS, cols.includes(c) ? up : ROWS);
        };
        g.clearing = new Map(goesWith(g.board, { rows, cols }).map(i => [i, turn(i)]));
        g.leaving = cols;
        g.phase = 'clear'; g.clock = 0;
    }

    // How a block that is going looks: 1 is whole, 0 is gone.
    g.goingAt = i => { const t = (g.clock - g.clearing.get(i) * SWEEP) / GO; return t <= 0 ? 1 : t >= 1 ? 0 : (1 - t) * (1 + t * 0.8); };
    
    const bounce = (time, much) => 1 + Math.sin(Math.min(1, g.clock / time) * Math.PI) * much;
    // A piece that was just put down, or just joined, swells for a moment: { x, y, k } around its middle.
    g.swell = id => {
        if (g.phase === 'set' && g.justSet?.id === id) return { x: g.justSet.x, y: g.justSet.y, k: bounce(SET, 0.09) };
        const met = g.phase === 'meet' && g.met.find(m => m.id === id);
        return met ? { ...middle(met.parts.flat()), k: bounce(MEET, 0.07) } : null;
    };

    // The shape in hand slides into the space it would take, so what you see is what you get.
    function glide(dt) {
        const { drag } = g, target = g.aimed(), cells = cellsOf(g.tray[drag.slot]);
        const x = target ? target.col + widthOf(cells) / 2 : drag.x;
        const y = target ? target.row + heightOf(cells) / 2 : drag.y - drag.lift;
        const k = 1 - Math.exp(-dt * (target ? 26 : 45));
        drag.atX += (x - drag.atX) * k;
        drag.atY += (y - drag.atY) * k;
        drag.grow = Math.min(1, drag.grow + dt * 8);
    }

    g.update = dt => {
        g.clock += dt;
        g.time += dt;
        g.tick(dt);
        const { offset, speed } = g;
        if (g.phase === 'rise') {
            const left = offset[0] * Math.exp(-dt * 15);
            offset.fill(left < 0.02 ? 0 : left);
            if (!offset[0]) settle();
        } else if (g.phase === 'set') {
            if (g.clock > SET) settle();
        } else if (g.phase === 'meet') {
            if (g.clock > MEET) settle();
        } else if (g.phase === 'fall') {
            let moving = false;
            for (let i = 0; i < offset.length; i++) {
                if (offset[i] >= 0 && !speed[i]) continue;
                speed[i] += 90 * dt; offset[i] += speed[i] * dt;
                if (offset[i] >= 0) { offset[i] = 0; speed[i] = speed[i] > 9 ? speed[i] * -0.24 : 0; }
                if (speed[i]) moving = true;
            }
            if (!moving) settle();
        } else if (g.phase === 'clear') {
            const from = Math.floor((g.clock - dt) / SWEEP), to = Math.floor(g.clock / SWEEP);
            for (const [i, n] of g.clearing) if (n > from && n <= to) fx.burst(i % COLS + 0.5, Math.floor(i / COLS) + 0.5, g.board[i].color, 3, 2.5);
            if (from < ROWS - 1 && to >= ROWS - 1) for (const c of g.leaving) fx.burst(c + 0.5, 0, 'bright', 12, 5);
            if (g.clock > SWEEP * ROWS + GO) {
                const result = settleBlocks(without(g.board, g.clearing.keys()), g.nextId);
                g.clearing.clear();
                g.board = result.board; g.nextId = result.nextId;
                result.falls.forEach((f, i) => { offset[i] = -f; speed[i] = 0; });
                g.phase = 'fall';
            }
        }
        g.quiet = g.phase === 'idle' && !g.drag && !g.keys ? g.quiet + dt : 0;
        for (const t of g.tray) {
            if (!t) continue;
            t.pop = Math.min(1, t.pop + dt * 5);
            t.spin = Math.abs(t.spin) < 0.01 ? 0 : t.spin * Math.exp(-dt * 16);
        }
        if (g.drag?.moved) glide(dt);
    };
    // The shapes rock and blink for a while after a move, then rest.
    g.busy = () => g.moving() || g.phase !== 'idle' || !!g.drag?.moved || g.quiet < 12 || g.tray.some(t => t && (t.pop < 1 || t.spin));

    // Where each shape on offer is drawn right now.
    g.waitingLook = n => {
        const t = g.tray[n], { x, y } = g.slot(n);
        // It comes in a little too far and settles back.
        const up = 1 + 2.7 * (t.pop - 1) ** 3 + 1.7 * (t.pop - 1) ** 2;
        const sway = Math.max(0, Math.min(1, g.quiet - 1, 12 - g.quiet)) * Math.sin(g.quiet * 1.6 + n * 1.3);
        return { x: x + (g.wide ? (1 - up) * 1.5 : 0), y: y + (g.wide ? 0 : (1 - up) * 1.5), turn: t.spin + sway * 0.07, alpha: (g.waiting?.slot === n ? 0.4 : 1) * Math.min(1, t.pop * 2) };
    };
    // Where the shape in hand is drawn, and whether it would go there.
    g.inHand = () => {
        const { drag, keys } = g, t = keys ? g.tray[keys.slot] : drag?.moved ? g.tray[drag.slot] : null;
        if (!t) return null;
        const target = g.aimed(), cells = cellsOf(t);
        return {
            cells, target, tone: toneOf(t.shape),
            x: keys ? (target?.col ?? keys.col) + widthOf(cells) / 2 : drag.atX,
            y: keys ? (target?.row ?? keys.row) + heightOf(cells) / 2 : drag.atY,
            size: keys ? 1 : SMALL + (1 - SMALL) * drag.grow
        };
    };

    function turn(n) {
        const t = g.tray[n];
        t.turns = (t.turns + 1) % 4;
        t.spin -= Math.PI / 2;
        g.quiet = 0;
        g.hasTurned = true;
        g.onChange();
    }
    g.press = p => {
        if (g.drag || g.waiting || (g.wide ? p.x < COLS + 0.1 : p.y < ROWS + 0.1)) return;
        g.keys = null;
        const n = Math.max(0, Math.min(2, Math.floor((g.wide ? p.y / ROWS : p.x / COLS) * 3)));
        if (!g.tray[n]) return;
        const { x, y } = g.slot(n);
        // A finger hides what is under it, so the shape rides above it.
        const lift = p.touch ? heightOf(cellsOf(g.tray[n])) / 2 + 0.9 : 0;
        g.drag = { slot: n, x: p.x, y: p.y, fromX: p.x, fromY: p.y, atX: x, atY: y, grow: 0, lift, moved: false };
    };
    g.move = p => {
        const { drag } = g;
        if (!drag) return;
        drag.x = p.x; drag.y = p.y;
        if (Math.hypot(p.x - drag.fromX, p.y - drag.fromY) > 0.25) drag.moved = true;
    };
    g.lift = p => {
        const { drag } = g;
        if (!drag) return;
        g.move(p);
        const target = g.aimed();
        const near = Math.hypot(p.x - drag.fromX, p.y - drag.fromY) < 0.6;
        g.drag = null; g.quiet = 0;
        if (target && g.phase === 'idle') put(target);
        else if (target) g.waiting = target;
        // A press that only drifted, as a headset's ray does, still turns the shape.
        else if (near) turn(drag.slot);
    };
    g.cancel = () => { g.drag = null; };

    g.key = key => {
        const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (!steps[key] && ![' ', 'Enter', 'r', '1', '2', '3'].includes(key)) return false;
        if (!g.keys) g.keys = { slot: 0, col: 3, row: 4 };
        const { keys } = g;
        if (key > '0' && key < '4') keys.slot = +key - 1;
        else if (key === 'r') { if (g.tray[keys.slot]) turn(keys.slot); }
        else if (steps[key]) { keys.col += steps[key][0]; keys.row += steps[key][1]; }
        else if (g.phase === 'idle') { const target = g.aimed(); if (target) put(target); }
        const cells = g.tray[keys.slot] ? cellsOf(g.tray[keys.slot]) : [[0, 0]];
        keys.col = Math.max(0, Math.min(COLS - widthOf(cells), keys.col));
        keys.row = Math.max(0, Math.min(ROWS - heightOf(cells), keys.row));
        return true;
    };

    g.covers = () => ({ x0: 0, y0: -BAR, x1: COLS + (g.wide ? 4.2 : 0), y1: ROWS + (g.wide ? 0 : TRAY) });
    g.layout = (w, h) => {
        const below = Math.min((w - 16) / COLS, (h - 8) / (ROWS + BAR + TRAY));
        const beside = Math.min((w - 16) / (COLS + 4.2), (h - 12) / (ROWS + BAR));
        g.wide = beside > below;
        const size = Math.min(80, g.wide ? beside : below);
        return { size, x: (w - size * (COLS + (g.wide ? 4.2 : 0))) / 2, y: (h - size * (ROWS + BAR + (g.wide ? 0 : TRAY))) / 2 + BAR * size };
    };
    function begin(saved) {
        const good = saved?.board?.length === COLS * ROWS;
        g.board = good ? saved.board : newBoard();
        g.tray = [0, 1, 2].map(n => { const t = good && saved.tray?.[n]; return t && SHAPES[t.shape] ? { shape: t.shape, turns: t.turns % 4 || 0, pop: 0, spin: 0 } : null; });
        g.nextId = good ? saved.nextId || 1000 : 1;
        g.offset.fill(0); g.speed.fill(0);
        g.phase = 'idle'; g.clearing.clear(); g.chain = 0; g.quiet = 0;
        g.drag = g.waiting = g.keys = g.justSet = null;
        fx.list = [];
        settle();
    }
    g.load = (saved, records) => { g.lines = Math.max(saved?.lines || 0, records?.blockFall_rows || 0); g.drops = saved?.drops || 0; g.hasTurned = Boolean(saved?.hasTurned); g.joined = saved?.joined || 0; g.topped = saved?.topped || 0; g.startGoal(saved?.goal); begin(saved); };
    g.save = () => ({ board: g.board, tray: g.tray.map(t => t && { shape: t.shape, turns: t.turns }), lines: g.lines, drops: g.drops, nextId: g.nextId, hasTurned: g.hasTurned, joined: g.joined, topped: g.topped, goal: g.savedGoal() });
    g.records = () => ({ blockFall_rows: g.lines });
    g.restart = () => { begin(null); g.onChange(); };
    g.status = () => `Cleared ${g.lines}`;
    g.next = () => '';
    g.goNext = () => {};
    g.hint = () => (g.drops < 2 ? 'Drag a shape into any open space.'
        : !g.hasTurned && g.here < 12 ? 'Tap a shape to turn it.'
        : g.lines < 2 ? 'Fill a row to clear it.'
        : !g.topped && g.here < 20 ? 'Fill a column to the top and it pops too.'
        : !g.joined && g.here < 12 ? 'Two of the same color join.' : g.goalText());
    return g;
}
