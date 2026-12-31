// Line Up (games/line-up): matches, lights, falling tiles, and the game as played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, FULL, PLAIN, DOUBLE, popsLeft, LEVELS, newBoard, newSquares, findRuns, findMove, swapped, neighbors, cellsToClear, popSquares, allGone, refill, bloomFor } from '../games/line-up/rules.js';
import { createGame } from '../games/line-up/gameplay.js';
import { bloomLook } from '../games/line-up/draw.js';
import { createEffects } from '../shared/puzzle/effects.js';

const start = (saved = null, records) => { const g = createGame(createEffects()); g.load(saved, records); run(g); return g; };
const run = (g, seconds = 20) => { for (let t = 0; t < seconds && g.phase !== 'idle' && g.phase !== 'done'; t += 1 / 60) g.update(1 / 60); };
const middle = i => ({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5 });
const tap = (g, i) => { g.press(middle(i)); g.lift(middle(i)); };

test('every level is the size of the board and has squares to pop', () => {
  for (const level of LEVELS) {
    assert.equal(level.length, ROWS);
    assert.ok(level.every(row => row.length === COLS));
    assert.ok(level.join('').includes('#'));
  }
});

test('a new board has no match yet and always a swap that makes one', () => {
  for (let i = 0; i < 50; i++) {
    const board = newBoard();
    assert.equal(findRuns(board).length, 0);
    const { a, b } = findMove(board);
    assert.ok(neighbors(a, b) && findRuns(swapped(board, a, b)).length > 0);
  }
});

test('the end of one row is not beside the start of the next', () => {
  assert.equal(neighbors(COLS - 1, COLS), false);
  assert.equal(neighbors(0, COLS), true);
});

test('three clear themselves, four the whole line, five every one of the kind', () => {
  const board = Array.from({ length: COLS * ROWS }, (_, i) => 10 + i);
  const row = n => { const b = [...board]; for (let i = 0; i < n; i++) b[i] = 1; b[COLS * 3] = 1; return b; };
  assert.equal(cellsToClear(row(3), findRuns(row(3))).length, 3);
  assert.equal(cellsToClear(row(4), findRuns(row(4))).length, COLS);
  const five = cellsToClear(row(5), findRuns(row(5)));
  assert.equal(five.length, 6);
  assert.ok(five.includes(COLS * 3));
});

test('no match is wasted: with no square under it, it pops another', () => {
  const squares = Array(COLS * ROWS).fill(-1);
  squares[10] = 0;
  const { sparks } = popSquares(squares, [0, 1, 2]);
  assert.equal(squares[10], FULL);
  assert.deepEqual(sparks.map(s => s.to), [10, 10, 10]);
  assert.ok(allGone(squares));
});

test('tiles fall straight down into the gaps, and new ones fill the top', () => {
  const board = Array.from({ length: COLS * ROWS }, (_, i) => 10 + i);
  const { board: next, falls } = refill(board, [COLS * 2]);
  assert.equal(next[COLS * 2], board[COLS]);
  assert.equal(next[COLS], board[0]);
  assert.ok(next[0] < 5);
  assert.deepEqual([falls[0], falls[COLS], falls[COLS * 2], falls[COLS * 3]], [1, 1, 1, 0]);
});

test('the progress bar only goes up, and is full when the level is done', () => {
  const g = start();
  g.moves = 9;
  assert.equal(g.progress(), 0);
  assert.match(g.hint(), /pop the squares under/i);
  let before = 0;
  for (let i = 0; i < 300 && g.phase !== 'done'; i++) {
    const { a, b } = findMove(g.board);
    tap(g, a); tap(g, b);
    run(g);
    assert.ok(g.progress() >= before - 1e-9);
    before = g.progress();
  }
  for (let i = 0; i < 120; i++) g.update(1 / 60);
  assert.ok(g.progress() > 0.99);
});

test('a swap that matches nothing slides back', () => {
  const g = start(), before = [...g.board];
  let pair = null;
  for (let i = 0; i < before.length - 1 && !pair; i++) if (neighbors(i, i + 1) && !findRuns(swapped(before, i, i + 1)).length) pair = [i, i + 1];
  tap(g, pair[0]); tap(g, pair[1]);
  run(g);
  assert.deepEqual(g.board, before);
  assert.equal(g.moves, 0);
});

test('any swaps that match finish a level, and the next one starts', () => {
  const reports = [];
  globalThis.KamekoSeason = { report: (game, stats) => reports.push({ game, ...stats }) };
  try {
    const g = start();
    for (let i = 0; i < 300 && g.phase !== 'done'; i++) {
      const { a, b } = findMove(g.board);
      tap(g, a); tap(g, b);
      run(g);
    }
    assert.equal(g.phase, 'done');
    assert.equal(g.next(), 'Next level');
    assert.deepEqual(reports.filter(r => r.level), [{ game: 'lineUp', level: 1, reached: 1 }]);
    assert.ok(reports.some(r => r.matches > 0 && r.chain > 0));
    g.goNext();
    assert.equal(g.status(), 'Level 2');
    assert.deepEqual(g.records(), { lineUp_level: 2 });
  } finally { delete globalThis.KamekoSeason; }
});

test('every shape for months ahead is even left and right, in one piece, and the same each time', () => {
  for (let week = 0; week < 26; week++) for (let n = 0; n < 9; n++) {
    const squares = newSquares(week, n), open = squares.flatMap((s, i) => (s > 0 ? [i] : []));
    assert.deepEqual(newSquares(week, n), squares);
    assert.ok(open.length >= 14 && open.length <= COLS * ROWS);
    assert.ok(open.every(i => squares[i - i % COLS + COLS - 1 - i % COLS] === squares[i]));
    if (!week) continue;
    const seen = new Set([open[0]]);
    for (const i of seen) for (const j of open) if (neighbors(i, j)) seen.add(j);
    assert.equal(seen.size, open.length);
  }
  assert.notDeepEqual(newSquares(1, 0), newSquares(2, 0));
});

test('a new week brings a new shape under the same tiles, and never takes a level back', () => {
  let today = 0;
  const at = (saved, weeks) => { const g = createGame(createEffects()); g.today = () => today; g.weeks = weeks; g.load(saved, { lineUp_level: 5 }); run(g); return g; };
  const g = at(null, { 0: 4 }), saved = g.save();
  today = 1;
  const next = at(saved, { 0: 4 });
  assert.deepEqual([next.board, next.squares, next.level, next.doneIn(0)], [g.board, newSquares(1, 0), 4, 4]);
  assert.match(next.hint(), /Last week you finished 4/);
  // A level that was finished, with Next level never pressed.
  assert.equal(at({ ...saved, squares: saved.squares.map(s => (s < 0 ? s : FULL)) }, { 0: 5 }).level, 5);
  // Saves from before there were weeks go on as they were.
  const { week, ...old } = saved;
  assert.deepEqual(at(old, {}).squares, g.squares);
});

test('a saved game comes back as it was, and a broken or older save keeps the level', () => {
  const g = start(), saved = JSON.parse(JSON.stringify(g.save()));
  assert.deepEqual(start(saved).board, g.board);
  assert.equal(start({ level: 4, board: [1], squares: [] }).status(), 'Level 5');
  const ahead = start(saved, { lineUp_level: 6 });
  assert.equal(ahead.status(), 'Level 6');
  assert.deepEqual(ahead.squares, newSquares(0, 0));
});

test('a shape tapped three times makes its twins wave, and the board stays as it was', () => {
  const g = createGame({ burst() {}, word() {}, list: [] });
  g.load(null, {});
  for (let i = 0; i < 600 && g.phase !== 'idle'; i++) g.update(1 / 60);
  const board = [...g.board], tap = () => { g.press({ x: 2.5, y: 2.5 }); g.lift(); };
  tap(); tap();
  assert.equal(g.wave, null);
  tap();
  g.update(0.3);
  const kind = g.board[g.wave.from];
  assert.ok(g.busy() && g.board.some((k, i) => k === kind && i !== g.wave.from && g.waving(i)));
  assert.ok(g.board.every((k, i) => k === kind || !g.waving(i)));
  for (let i = 0; i < 120; i++) g.update(1 / 60);
  assert.equal(g.wave, null);
  assert.deepEqual(g.board, board);
});

test('every shape cleared takes exactly one off the count, wherever the match is', () => {
  const g = start(), counts = [];
  g.onChange = () => counts.push([popsLeft(g.squares), g.clearing.length]);
  assert.equal(popsLeft(g.squares), 26);
  let left = 26;
  for (let i = 0; i < 100 && g.phase !== 'done'; i++) {
    const { a, b } = findMove(g.board);
    tap(g, a); tap(g, b);
    run(g);
  }
  for (const [now, cleared] of counts) {
    if (!cleared) continue;
    assert.equal(now, Math.max(0, left - cleared));
    left = now;
  }
  assert.equal(left, 0);
});

test('a week starts with plain squares and brings more double ones each level', () => {
  for (const week of [0, 1, 7]) {
    assert.ok(!newSquares(week, 0).includes(DOUBLE));
    assert.ok(!newSquares(week, 6).includes(PLAIN));
    for (const n of [1, 2, 3]) assert.ok(newSquares(week, n).includes(DOUBLE) && newSquares(week, n).includes(PLAIN));
  }
  assert.match(createdAt(1).hint(), /with a frame take two pops/);
});
const createdAt = n => { const g = createGame(createEffects()); g.today = () => 0; g.weeks = { 0: n }; g.load(null, {}); g.greeting = ''; return g; };

test('a level begun when squares took three lights goes on, and never needs more than before', () => {
  const g = start(), old = g.save();
  old.squares = g.squares.map((s, i) => (s < 0 ? s : i % 4));
  const next = start(old);
  next.squares.forEach((s, i) => assert.ok(s >= old.squares[i] && (s < 0) === (old.squares[i] < 0)));
  assert.ok(next.progress() > 0 && next.progress() < 1);
});

test('a shape with no square under it flies to the nearest one, the same way each time', () => {
  const fly = () => { const squares = Array(COLS * ROWS).fill(-1); squares[8] = squares[48] = PLAIN; return popSquares(squares, [0, 55]).sparks; };
  assert.deepEqual(fly(), [{ from: 0, to: 8 }, { from: 55, to: 48 }]);
  assert.deepEqual(fly(), fly());
});

test('what a four or a five reaches is shown, and each reason is said three times at most', () => {
  const row = 5 * COLS;
  // A fresh game each time, because new shapes are random and could finish the level.
  const swap = (kinds, told) => {
    const g = start();
    g.told = told;
    g.board = g.board.map((_, i) => 1 + (i % COLS + Math.floor(i / COLS) * 2) % 4);
    kinds.forEach((k, c) => { g.board[row + c] = k; });
    g.board[row - COLS + 2] = 0;                  // moves down into the gap
    g.board[0] = 0;
    tap(g, row - COLS + 2); tap(g, row + 2);
    while (g.phase === 'swap') g.update(1 / 60);
    return g;
  };
  const told = {};
  for (let n = 0; n < 4; n++) {
    const g = swap([0, 0, 9, 0, 1, 2, 3], told);
    assert.deepEqual(g.beams.map(b => [b.x0, b.y0, b.x1, b.y1]).find(b => b[1] === b[3]), [0, 5.5, COLS, 5.5]);
    assert.equal(g.hint() === 'Four in a row clears the whole line.', n < 3);
  }
  const g = swap([0, 0, 9, 0, 0, 2, 3], told);
  assert.match(g.hint(), /Five in a row/);
  assert.ok(g.beams.some(b => b.x0 === 2.5 && b.y0 === 5.5 && b.x1 === 0.5 && b.y1 === 0.5));
  assert.deepEqual(start(JSON.parse(JSON.stringify(g.save()))).told, { four: 3, five: 1 });
});

test('a finished level gathers the last shapes into a bloom of its own, inside the board, and then rests', () => {
  const g = start();
  g.squares = g.squares.map(s => (s < 0 ? s : FULL));
  const done = start(JSON.parse(JSON.stringify(g.save())));
  assert.equal(done.phase, 'done');
  assert.deepEqual(bloomFor(3, g.board), bloomFor(3, g.board));
  assert.ok(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => JSON.stringify(bloomFor(n, []).map(p => [p.kind, p.r])))).size > 6);
  for (let level = 0; level < 60; level++) {
    const own = bloomFor(level, done.board).filter(p => p.from >= 0);
    assert.equal(new Set(own.map(p => p.from)).size, own.length);
    assert.ok(own.every(p => done.board[p.from] === p.kind));
  }
  const first = bloomLook(done).shapes;
  done.bloom.forEach((p, n) => { if (p.from >= 0) assert.deepEqual([first[n].x, first[n].y], [p.from % COLS + 0.5, Math.floor(p.from / COLS) + 0.5]); });
  for (let i = 0; i < 660; i++) {
    done.update(1 / 60);
    for (const { x, y, k } of bloomLook(done).shapes) assert.ok(x - k > -0.1 && x + k < COLS + 0.1 && y - k > 0 && y + k < ROWS);
  }
  assert.equal(done.busy(), false);
  done.goNext();
  assert.deepEqual(bloomLook(done), { shapes: [], star: 0 });
});
