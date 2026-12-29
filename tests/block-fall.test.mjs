// Block Fall (games/block-fall): where shapes go, rows, chains, what is offered, and the game as played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, SHAPES, GOOD, newBoard, at, turned, widthOf, heightOf, free, spots, fitsSomewhere, nearest, rate, bestSpot, offer, place, fullRows, without, settleBlocks, canRise, risen } from '../games/block-fall/rules.js';
import { createGame } from '../games/block-fall/gameplay.js';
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
  assert.deepEqual(fullRows(board), [ROWS - 1]);
  const { board: next, falls } = settleBlocks(without(board, [ROWS - 1]), 900, ROWS - 1);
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
  for (let i = 0; i < 30; i++) assert.equal(fullRows(risen(newBoard(), 1).board).length, 0);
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

test('a turn sign beside every shape but the square, and a word about it until you turned one', () => {
  const g = createGame(createEffects());
  g.load({ board: Array(COLS * ROWS).fill(null), tray: [{ shape: 4, turns: 0 }, { shape: 0, turns: 0 }, { shape: 6, turns: 0 }], drops: 40, lines: 90 }, {});
  for (let i = 0; i < 300; i++) g.update(1 / 60);
  assert.equal(g.sign(0), null);
  assert.ok(g.sign(1) && g.sign(2));
  g.greeting = '';
  assert.match(g.hint(), /Tap a shape to turn it/);
  const at = g.slot(1);
  g.press(at); g.lift(at);
  assert.equal(g.tray[1].turns, 1);
  assert.equal(g.hint(), g.goalText());
  assert.equal(g.save().hasTurned, true);
});
