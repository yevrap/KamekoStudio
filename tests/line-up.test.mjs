// Line Up (games/line-up): matches, lights, falling tiles, and the game as played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, FULL, LEVELS, newBoard, newSquares, findRuns, findMove, swapped, neighbors, cellsToClear, lightSquares, allLit, refill } from '../games/line-up/rules.js';
import { createGame } from '../games/line-up/gameplay.js';
import { createEffects } from '../shared/puzzle/effects.js';

const start = (saved = null, records) => { const g = createGame(createEffects()); g.load(saved, records); run(g); return g; };
const run = (g, seconds = 20) => { for (let t = 0; t < seconds && g.phase !== 'idle' && g.phase !== 'done'; t += 1 / 60) g.update(1 / 60); };
const middle = i => ({ x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5 });
const tap = (g, i) => { g.press(middle(i)); g.lift(middle(i)); };

test('every level is the size of the board and has squares to light', () => {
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

test('no match is wasted: light with nowhere to go moves to a square that needs it', () => {
  const squares = Array(COLS * ROWS).fill(-1);
  squares[10] = 0;
  const { sparks } = lightSquares(squares, [0, 1, 2]);
  assert.equal(squares[10], FULL);
  assert.deepEqual(sparks.map(s => s.to), [10, 10, 10]);
  assert.ok(allLit(squares));
});

test('tiles fall straight down into the gaps, and new ones fill the top', () => {
  const board = Array.from({ length: COLS * ROWS }, (_, i) => 10 + i);
  const { board: next, falls } = refill(board, [COLS * 2]);
  assert.equal(next[COLS * 2], board[COLS]);
  assert.equal(next[COLS], board[0]);
  assert.ok(next[0] < 5);
  assert.deepEqual([falls[0], falls[COLS], falls[COLS * 2], falls[COLS * 3]], [1, 1, 1, 0]);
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

test('a saved game comes back as it was, and a broken or older save keeps the level', () => {
  const g = start(), saved = JSON.parse(JSON.stringify(g.save()));
  assert.deepEqual(start(saved).board, g.board);
  assert.equal(start({ level: 4, board: [1], squares: [] }).status(), 'Level 5');
  const ahead = start(saved, { lineUp_level: 6 });
  assert.equal(ahead.status(), 'Level 6');
  assert.deepEqual(ahead.squares, newSquares(5));
});
