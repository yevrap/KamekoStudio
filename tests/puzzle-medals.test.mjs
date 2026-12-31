// The medals of the calm puzzles come the moment they are earned, not with the next thing you do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../shared/medals.js';
import { keep } from '../shared/puzzle/saving.js';
import { createEffects } from '../shared/puzzle/effects.js';
import { createGame as createDrop } from '../games/drop-merge/gameplay.js';
import { addPiece, BIGGEST, JAR, RADII } from '../games/drop-merge/rules.js';
import { createGame as createBlock } from '../games/block-fall/gameplay.js';
import { at, COLS, ROWS } from '../games/block-fall/rules.js';
import { createGame as createLine } from '../games/line-up/gameplay.js';
import { FULL } from '../games/line-up/rules.js';

// Plays a game with real saving and real medals. Says which medals came, and when.
function open(id, createGame, records, play) {
  const kept = new Map(Object.entries(records)), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  const before = globalThis.localStorage, got = [];
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  globalThis.KamekoSeason = { report: (game, stats) => got.push(...report(game, stats, { storage }).medals.filter(m => m.id === id).map(m => m.grade)) };
  try {
    const g = createGame(createEffects()), saves = keep(id, g);
    saves.load();
    g.onChange = saves.store;
    play(g, got, seconds => { for (let t = 0; t < seconds; t += 1 / 60) g.update(1 / 60); });
  } finally {
    delete globalThis.KamekoSeason;
    Object.defineProperty(globalThis, 'localStorage', { value: before, configurable: true, writable: true });
  }
}

test('Drop & Merge: the biggest circle brings its medal while it is still in the jar', () => {
  open('dropMerge', createDrop, {}, (g, got, run) => {
    addPiece(g.jar, BIGGEST - 1, 180, JAR.h - RADII[BIGGEST - 1]);
    addPiece(g.jar, BIGGEST - 1, 182, 200);
    g.jar.still = 0;
    for (let i = 0; i < 120 && !g.jar.pieces.some(p => p.level === BIGGEST); i++) run(1 / 60);
    assert.ok(g.jar.pieces.some(p => p.level === BIGGEST));
    assert.deepEqual([g.total, got], [1, ['bronze']]);
    run(3);
    assert.deepEqual([g.total, got], [1, ['bronze']], 'counted twice');
  });
});

test('Block Fall: the row that reaches fifty brings the medal', () => {
  open('blockFall', createBlock, { blockFall_rows: '49' }, (g, got, run) => {
    run(3);
    g.board = Array(COLS * ROWS).fill(null);
    for (let c = 2; c < COLS; c++) g.board[at(c, ROWS - 1)] = { id: 900 + c, color: 'quiet' };
    g.tray[0] = { shape: 0, turns: 0, pop: 1, spin: 0 };
    g.phase = 'idle';
    g.keys = { slot: 0, col: 0, row: ROWS - 1 };
    g.key(' ');
    run(0.4);
    assert.deepEqual([g.lines, got], [50, ['bronze']]);
  });
});

test('Line Up: the fifth level brings its medal as it opens', () => {
  open('lineUp', createLine, { lineUp_level: '4' }, (g, got, run) => {
    run(3);
    g.squares = g.squares.map(s => (s < 0 ? s : FULL));
    g.phase = 'done';
    g.goNext();
    assert.deepEqual([g.level, got], [4, ['bronze']]);
  });
});
