// Block Fall (games/block-fall): where shapes go, rows, chains, what is offered, and the game as played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, SHAPES, GOOD, newBoard, at, turned, widthOf, heightOf, free, spots, fitsSomewhere, nearest, rate, bestSpot, offer, place, fullLines, without, settleBlocks, canRise, risen, join, goesWith, toneOf } from '../games/block-fall/rules.js';
import { createGame, DOT } from '../games/block-fall/gameplay.js';
import { faces, faceAt } from '../games/block-fall/faces.js';
import { paletteFor } from '../shared/puzzle/palette.js';
import { createEffects } from '../shared/puzzle/effects.js';

const start = (saved = null, records) => { const g = createGame(createEffects()); g.load(saved, records); run(g); return g; };
const run = (g, seconds = 20) => { do g.update(1 / 60); while ((seconds -= 1 / 60) > 0 && g.phase !== 'idle'); };
const fill = (board, r, from, to, id = 500 + r) => { for (let c = from; c < to; c++) board[at(c, r)] = { id, color: 1 }; return board; };
// Drags the shape in a slot to a place on the board, with a mouse.
function drag(g, slot, spot) {
  const from = g.slot(slot);
  const to = { x: spot.col + widthOf(spot.cells) / 2, y: spot.row + heightOf(spot.cells) / 2 };
  g.press(from); g.move(to); g.update(1 / 60); g.lift(to);
}
const spotFor = (g, slot) => {
  const { shape, turns } = g.tray[slot];
  return [...spots(g.board, shape)].filter(s => s.turns === turns).sort((a, b) => rate(g.board, b).score - rate(g.board, a).score)[0];
};

test('four turns bring every shape back, and it always starts in the corner', () => {
  SHAPES.forEach((cells, shape) => {
    const key = c => c.map(String).sort().join(' ');
    assert.equal(key(turned(shape, 4)), key(cells));
    for (let t = 0; t < 4; t++) assert.deepEqual([Math.min(...turned(shape, t).map(c => c[0])), Math.min(...turned(shape, t).map(c => c[1]))], [0, 0]);
  });
});

test('a shape goes in any open space, also under others, and never outside or on top', () => {
  const board = fill(newBoard(), 4, 0, COLS);
  const cells = turned(0, 0);
  assert.ok(free(board, cells, 0, 7), 'under a full row');
  assert.ok(!free(board, cells, 3, 4) && !free(board, cells, COLS - 1, 0) && !free(board, cells, 0, ROWS));
  assert.deepEqual(nearest(board, cells, 0.2, 4.4), { col: 0, row: 5 });
  assert.equal(nearest(fill(newBoard(), 0, 0, COLS), turned(3, 1), 0, -3), null);
});

test('a full row goes and what is above it falls as whole shapes', () => {
  let board = fill(newBoard(), ROWS - 1, 0, COLS);
  board = place(board, turned(4, 0), 2, ROWS - 3, 7, 1);
  assert.deepEqual(fullLines(board), { rows: [ROWS - 1], cols: [] });
  const { board: next, falls } = settleBlocks(without(board, goesWith(board, { rows: [ROWS - 1] })), 900);
  assert.ok(next[at(2, ROWS - 1)] && next[at(3, ROWS - 2)] && !next[at(2, ROWS - 3)]);
  assert.equal(falls[at(2, ROWS - 1)], 1);
});

test('the three on offer always include one with a good place to go', () => {
  for (let i = 0; i < 40; i++) {
    const { board } = risen(newBoard(), 1);
    const tray = [];
    for (let n = 0; n < 3; n++) tray.push(offer(board, tray.map(t => t.shape)));
    assert.ok(tray.every(t => fitsSomewhere(board, t.shape)));
    // Where no shape has a really good place, close to the best there is will do.
    const top = Math.max(...SHAPES.map((_, shape) => bestSpot(board, shape)?.score || 0));
    assert.ok(tray.some(t => bestSpot(board, t.shape).score >= Math.min(GOOD, top * 0.9)));
  }
});

test('rows come up only on a nearly empty board, each with a gap', () => {
  assert.ok(canRise(newBoard()));
  assert.ok(!canRise(fill(newBoard(), 1, 0, 1)));
  for (let i = 0; i < 30; i++) assert.equal(fullLines(risen(newBoard(), 1).board).rows.length, 0);
});

test('dragging puts a shape where the preview shows it; a tap turns it', () => {
  const g = start(), spot = spotFor(g, 1);
  const { turns } = g.tray[1];
  g.press(g.slot(1)); g.lift(g.slot(1));
  assert.equal(g.tray[1].turns, (turns + 1) % 4);
  for (let i = 0; i < 3; i++) { g.press(g.slot(1)); g.lift(g.slot(1)); }
  const held = g.slot(1), to = { x: spot.col + widthOf(spot.cells) / 2, y: spot.row + heightOf(spot.cells) / 2 };
  g.press(held); g.move(to);
  assert.deepEqual([g.inHand().target.col, g.inHand().target.row], [spot.col, spot.row]);
  g.lift(to);
  for (const [x, y] of spot.cells) assert.ok(g.board[at(spot.col + x, spot.row + y)]);
  assert.equal(g.tray[1], null);
  run(g);
  assert.ok(g.tray[1], 'a new shape takes its place');
});

test('letting go over the shapes on offer puts it back', () => {
  const g = start(), before = JSON.stringify(g.board);
  g.press(g.slot(0)); g.move(g.slot(2)); g.lift(g.slot(2));
  assert.ok(g.tray[0]);
  assert.equal(JSON.stringify(g.board), before);
});

test('two hundred shapes in a row: rows clear, are counted and reported, and it never gets stuck', () => {
  let reported = 0;
  globalThis.KamekoSeason = { report: (game, stats) => { assert.equal(game, 'blockFall'); if (stats.level) return; assert.ok(stats.chain > 0); reported += stats.rows; } };
  try {
    const g = start();
    for (let i = 0; i < 200; i++) {
      assert.equal(g.phase, 'idle');
      let slot = [0, 1, 2].find(n => spotFor(g, n));
      if (slot === undefined) {
        // Some shape fits once it is turned.
        slot = [0, 1, 2].find(n => fitsSomewhere(g.board, g.tray[n].shape));
        while (!spotFor(g, slot)) { g.press(g.slot(slot)); g.lift(g.slot(slot)); }
      }
      drag(g, slot, spotFor(g, slot));
      run(g);
    }
    assert.equal(g.drops, 200);
    assert.ok(g.lines > 20, `only ${g.lines} rows`);
    assert.equal(reported, g.lines);
  } finally { delete globalThis.KamekoSeason; }
});

test('a saved board comes back, and the count is the higher of the save and the record', () => {
  const g = start(), saved = JSON.parse(JSON.stringify(g.save())), again = start(saved, { blockFall_rows: 12 });
  assert.deepEqual(again.board, saved.board);
  assert.deepEqual(again.tray.map(t => t.shape), g.tray.map(t => t.shape));
  assert.equal(again.lines, 12);
  assert.ok(start({ board: [1, 2], lines: 5 }).tray.every(Boolean));
});

const empty = tray => ({ board: Array(COLS * ROWS).fill(null), tray, drops: 40, lines: 90 });

test('every shape stands on a turntable that turns with it, the square too, and one arrow at a time until you turned one', () => {
  const g = createGame(createEffects());
  g.load(empty([{ shape: 4, turns: 0 }, { shape: 0, turns: 0 }, { shape: 6, turns: 0 }]), {});
  const arrows = new Set();
  for (let i = 0; i < 400; i++) {
    g.update(1 / 60);
    const on = [0, 1, 2].filter(n => g.dial(n).arrow);
    assert.equal(on.length, 1);
    arrows.add(on[0]);
  }
  assert.equal(arrows.size, 3);
  assert.match(g.hint(), /Tap a shape to turn it/);
  const spot = g.slot(0);
  g.press(spot); g.lift(spot);
  run(g, 2); for (let i = 0; i < 120; i++) g.update(1 / 60);
  assert.ok(Math.abs(g.dial(0).turn - Math.PI / 2) < 0.02, 'the square turned');
  assert.ok([0, 1, 2].every(n => !g.dial(n).arrow));
  assert.equal(g.save().hasTurned, true);
});

test('every shape has its own color', () => {
  for (const dark of [true, false]) assert.equal(new Set(SHAPES.map((_, s) => paletteFor(dark).tones[toneOf(s)])).size, SHAPES.length);
});

test('two of a color that touch become one, and a row takes all of it; gray ones stay apart', () => {
  let board = place(newBoard(), [[0, 0], [0, 1]], 0, 7, 1, 3);
  board = place(board, [[0, 0], [1, 0]], 1, 8, 2, 3);
  board = place(board, [[0, 0]], 3, 8, 3, 4);
  board = place(place(board, [[0, 0]], 6, 0, 4, 'quiet'), [[0, 0]], 7, 0, 5, 'quiet');
  const { board: next, met } = join(board);
  assert.equal(met.length, 1);
  assert.equal(met[0].parts.length, 2);
  assert.ok(next[at(0, 7)] === next[at(2, 8)] && next[at(0, 7)].joined);
  assert.ok(next[at(6, 0)].id !== next[at(7, 0)].id);
  assert.deepEqual(join(next).met, [], 'only once');
  // Row 8 takes the block over it, and nothing else outside the row.
  assert.deepEqual(goesWith(next, { rows: [8] }).sort((a, b) => a - b), [at(0, 7), at(0, 8), at(1, 8), at(2, 8), at(3, 8)]);
  assert.deepEqual(goesWith(board, { rows: [8] }).length, 4, 'not joined, so only the row');
});

test('what lights up before you let go is what goes, joined ones whole, and friends smile', () => {
  const g = createGame(createEffects());
  const board = newBoard(), put = (cells, col, row, id, color) => place(board, cells, col, row, id, color).forEach((b, i) => { board[i] = b; });
  put(turned(3, 0), 0, 9, 1, 'quiet');
  put([[0, 0], [0, 1], [0, 2]], 4, 6, 2, toneOf(0));
  put([[0, 0]], 7, 9, 3, 'quiet');
  put([[0, 0]], 4, 9, 6, 'quiet');
  put([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], 0, 2, 4, 'quiet');
  put([[0, 0], [0, 1]], 5, 7, 5, toneOf(0));
  g.load({ ...empty([{ shape: 0, turns: 0 }, { shape: 4, turns: 0 }, { shape: 6, turns: 0 }]), board }, {});
  run(g);
  // The bar fills the last two places of the bottom row, under the joined one of its color.
  const to = { x: 6, y: 9.5 };
  g.press(g.slot(0)); g.move(to);
  assert.deepEqual([g.inHand().target.col, g.inHand().target.row], [5, 9]);
  const shown = [...g.preview().cells].sort((a, b) => a - b);
  assert.equal(shown.length, COLS + 5);
  assert.equal(g.preview().friends.size, 1);
  assert.ok(faces(g).filter(f => f.mood === 'happy').length >= 2);
  g.lift(to);
  while (g.phase !== 'clear') g.update(1 / 60);
  assert.deepEqual([...g.clearing.keys()].sort((a, b) => a - b), shown);
  run(g);
  assert.equal(g.lines, 91);
});

test('every piece has one face, on one of its blocks', () => {
  SHAPES.forEach((_, shape) => { for (let t = 0; t < 4; t++) {
    const cells = turned(shape, t), { x, y } = faceAt(cells);
    for (const dx of [-0.23, 0.23]) assert.ok(cells.some(([a, b]) => Math.floor(x + dx) === a && Math.floor(y) === b), `${shape} ${t}`);
  } });
  const g = start(), ids = new Set(g.board.filter(Boolean).map(b => b.id));
  assert.equal(faces(g).length, ids.size + 3);
  assert.ok(faces(g).filter(f => f.slot === undefined).every(f => f.mood === 'asleep'), 'the gray ones sleep');
});

test('the waiting shapes look at the dot on their turntable, and follow it as it turns', () => {
  const g = createGame(createEffects());
  g.load(empty([{ shape: 4, turns: 0 }, { shape: 7, turns: 1 }, { shape: 2, turns: 3 }]), {});
  for (let i = 0; i < 120; i++) g.update(1 / 60);
  const check = () => [0, 1, 2].forEach(n => {
    const f = faces(g).find(o => o.slot === n), { x, y, turn } = g.dial(n);
    const dot = [x + Math.sin(turn) * DOT.far - f.x, y - Math.cos(turn) * DOT.far - f.y];
    const seen = [f.look[0] * Math.cos(f.turn) - f.look[1] * Math.sin(f.turn), f.look[0] * Math.sin(f.turn) + f.look[1] * Math.cos(f.turn)];
    const same = (dot[0] * seen[0] + dot[1] * seen[1]) / Math.hypot(...dot) / Math.hypot(...seen);
    assert.ok(same > 0.999, `shape ${n} looks elsewhere`);
  });
  check();
  for (let tap = 0; tap < 4; tap++) {
    for (const n of [0, 1, 2]) { g.press(g.slot(n)); g.lift(g.slot(n)); }
    for (let i = 0; i < 30; i++) { g.update(1 / 60); check(); }
  }
});

test('when a row clears, loose pieces below it fall too, and a shape you put in the air hangs until then', () => {
  const g = createGame(createEffects());
  let board = fill(newBoard(), 5, 0, COLS - 2).map(b => b && { ...b, color: 'quiet' });
  board = place(board, [[0, 0], [1, 0]], 0, 6, 1, 'quiet');           // over nothing, below the row
  for (let c = 3; c < COLS; c++) board = place(board, [[0, 0]], c, 9, 20 + c, 'quiet');
  for (let c = 3; c < COLS; c++) board = place(board, [[0, 0]], c, 8, 40 + c, 'quiet');
  for (let c = 0; c < COLS; c += 2) board = place(board, [[0, 0]], c, 1, 60 + c, 'quiet');
  g.load({ ...empty([{ shape: 0, turns: 0 }, { shape: 4, turns: 0 }, { shape: 0, turns: 0 }]), board }, {});
  run(g);
  assert.ok(g.board[at(0, 6)], 'it hangs while no row clears');
  drag(g, 0, { cells: turned(0, 0), col: COLS - 2, row: 5 });
  while (g.phase !== 'fall') g.update(1 / 60);
  assert.ok(g.board[at(0, 9)] && !g.board[at(0, 6)], 'it fell to the bottom');
});

test('a column filled from the bottom to the top pops too, bottom first, and counts like a row', () => {
  const g = createGame(createEffects()), told = [];
  let board = newBoard();
  for (let r = 2; r < ROWS; r++) board = place(board, [[0, 0]], 3, r, 10 + r, 'quiet');
  for (let c = 0; c < COLS; c++) if (c !== 3) board = place(place(board, [[0, 0]], c, 9 - c % 2, 30 + c, 'quiet'), [[0, 0]], c, 5, 50 + c, 'quiet');
  board[at(7, 5)] = null;
  for (let c = 4; c < COLS; c++) board = place(board, [[0, 0], [0, 1]], c, 6, 70 + c, 'quiet');
  g.load({ ...empty([{ shape: 0, turns: 1 }, { shape: 4, turns: 0 }, { shape: 6, turns: 0 }]), board }, {});
  assert.match(g.hint(), /turn it/);
  g.hasTurned = true;
  assert.match(g.hint(), /column to the top/);
  const before = g.lines, spot = { cells: turned(0, 1), col: 3, row: 0 };
  globalThis.KamekoSeason = { report: (_, stats) => told.push(stats) };
  try {
    g.press(g.slot(0)); g.move({ x: 3.5, y: 1 });
    assert.deepEqual(g.preview().cells, Array.from({ length: ROWS }, (_, r) => at(3, r)), 'all of it lights up first');
    g.cancel();
    drag(g, 0, spot);
    while (g.phase !== 'clear') g.update(1 / 60);
    for (let i = 0; i < 8; i++) g.update(1 / 60);
    assert.ok(g.goingAt(at(3, 9)) < 1 && g.goingAt(at(3, 0)) === 1, 'from the bottom up');
    run(g);
  } finally { delete globalThis.KamekoSeason; }
  assert.equal(g.lines, before + 1);
  assert.equal(g.topped, 1);
  assert.equal(told[0].rows, 1);
  assert.doesNotMatch(g.hint(), /column to the top/, 'told once it happened');
  assert.equal(start(JSON.parse(JSON.stringify(g.save()))).topped, 1);
});

test('a row and a column that cross go together, and count as two', () => {
  let board = newBoard();
  for (let r = 0; r < ROWS; r++) board = place(board, [[0, 0]], 2, r, 10 + r, 'quiet');
  board = fill(board, 9, 0, COLS);
  assert.deepEqual(fullLines(board), { rows: [9], cols: [2] });
  assert.equal(goesWith(board, fullLines(board)).length, ROWS + COLS - 1);
});
