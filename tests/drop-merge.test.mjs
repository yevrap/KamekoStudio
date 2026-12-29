// Drop & Merge (games/drop-merge): joining, the biggest piece, a full jar, and saving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JAR, RADII, BIGGEST, newJar, addPiece, stepJar, pickPiece } from '../games/drop-merge/rules.js';
import { createGame } from '../games/drop-merge/gameplay.js';
import { createEffects } from '../shared/puzzle/effects.js';

const start = (saved = null, records) => { const g = createGame(createEffects(45)); g.load(saved, records); return g; };
const step = (jar, seconds) => { const all = []; for (let t = 0; t < seconds; t += 1 / 60) all.push(...stepJar(jar)); return all; };
const play = (g, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) g.update(1 / 60); };

test('two of the same join into one of the next size', () => {
  const jar = newJar();
  addPiece(jar, 1, 150, 470);
  addPiece(jar, 1, 160, 300);
  const events = step(jar, 1.5);
  assert.deepEqual(events.filter(e => e.type === 'merge').map(e => e.level), [2]);
  assert.deepEqual(jar.pieces.map(p => p.level), [2]);
});

test('two different ones stay apart, inside the jar and not in each other', () => {
  const jar = newJar();
  addPiece(jar, 0, 180, 100);
  addPiece(jar, 2, 185, 300);
  step(jar, 3);
  assert.equal(jar.pieces.length, 2);
  const [a, b] = jar.pieces;
  for (const p of jar.pieces) {
    assert.ok(p.x >= p.r - 1 && p.x <= JAR.w - p.r + 1 && p.y <= JAR.h - p.r + 1);
  }
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - 2);
});

test('the biggest piece grows what it touches and leaves', () => {
  const jar = newJar();
  addPiece(jar, BIGGEST, 180, JAR.h - RADII[BIGGEST]);
  addPiece(jar, 1, 180 + RADII[BIGGEST] + RADII[1], JAR.h - RADII[1]);
  const events = step(jar, 2);
  assert.equal(events.filter(e => e.type === 'glow').length, 1);
  assert.deepEqual(jar.pieces.map(p => p.level), [2]);
});

test('new pieces are an even pick of the three smallest', () => {
  assert.deepEqual([0, 0.34, 0.5, 0.67, 0.99].map(n => pickPiece(() => n)), [0, 1, 1, 2, 2]);
});

test('a tap drops the piece in hand there, and a second one waits its turn', () => {
  const g = start(), [next] = g.queue;
  g.press({ x: 90, y: 200 }); g.lift({ x: 90, y: 200 });
  g.lift({ x: 90, y: 200 });
  assert.equal(g.jar.pieces.length, 1);
  assert.equal(g.jar.pieces[0].x, 90);
  assert.equal(g.held, next);
  play(g, 0.5);
  g.lift({ x: -500, y: 0 });
  assert.equal(g.jar.pieces.length, 2);
  assert.ok(g.inHand().x >= RADII[g.held]);
});

test('a full jar empties and play goes on with the count kept', () => {
  const reports = [];
  globalThis.KamekoSeason = { report: (game, stats) => reports.push({ game, ...stats }) };
  try {
    const g = start();
    let fresh = 0, before = 0;
    for (let i = 0; i < 900 && !fresh; i++) {
      g.lift({ x: 20 + (i * 97) % 320, y: 0 });
      play(g, 0.45);
      if (g.jar.drops < before) fresh++;
      before = g.jar.drops;
    }
    assert.equal(fresh, 1, 'the jar never filled up');
    // One report can hold two: the biggest piece can grow several others at once.
    const made = reports.reduce((sum, r) => sum + (r.biggest || 0), 0);
    assert.equal(g.total, made);
    assert.ok(reports.some(r => r.merges === 1 && r.chain >= 1 && r.game === 'dropMerge'));
    play(g, 3);
    g.lift({ x: 100, y: 0 });
    assert.equal(g.jar.pieces.length, 1);
  } finally { delete globalThis.KamekoSeason; }
});

test('a saved jar comes back, and the count is the higher of the save and the record', () => {
  const g = start();
  g.lift({ x: 90, y: 0 });
  play(g, 2);
  const saved = JSON.parse(JSON.stringify(g.save())), again = start(saved, { dropMerge_made: 7 });
  assert.equal(again.jar.pieces.length, 1);
  assert.equal(again.held, g.held);
  assert.equal(again.total, 7);
  assert.equal(start({ pieces: [[99, 1, 1], [1, 'x', 2]], held: 50, total: 3 }).jar.pieces.length, 0);
});

test('a long chain makes the jar hop, and hopping moves nothing for real', () => {
  const fx = { burst() {}, word() {} }, g = createGame(fx);
  g.load(null, {});
  addPiece(g.jar, 0, 100, 480); addPiece(g.jar, 0, 141, 480);
  g.chain = 3; g.chainLeft = 1;
  let top = 0;
  for (let i = 0; i < 90; i++) {
    g.update(1 / 60);
    for (const p of g.jar.pieces) {
      top = Math.max(top, g.lifted(p));
      assert.ok(p.y > 400, 'the pile itself should stay');
    }
  }
  assert.ok(top > 15);
  assert.equal(g.hop, 0);
});

test('a new level counts the circles already in the jar, but always leaves one to make', () => {
  const open = (week, done, levels, goal) => {
    const g = createGame(createEffects(45));
    g.today = () => week;
    g.weeks = { [week]: done };
    g.load({ pieces: levels.map((n, i) => [n, 70 + i * 220, 430]), held: 0, queue: [0, 0], goal }, {});
    g.greeting = '';
    return g;
  };
  // Week 0: level 4 is one orange circle (5), level 5 is two.
  const g = open(0, 3, [5]);
  assert.deepEqual([g.goal.kind, g.goalLeft(), g.goalText()], [5, 1, 'Make one more orange circle']);
  g.count(5);
  assert.deepEqual([g.doneIn(0), g.goal.need, g.goalLeft(), g.goalText()], [4, 2, 1, 'Make one more orange circle']);
  assert.equal(open(0, 4, []).goalText(), 'Make 2 orange circles');
  // Two there already still leaves one, also after a reload.
  const two = open(0, 4, [5, 5], open(0, 4, [5, 5]).save().goal);
  two.lift({ x: 180, y: 0 });
  assert.deepEqual([two.doneIn(0), two.goalLeft()], [4, 1]);
  // Begun before they counted, with both in the jar: the next drop finishes it.
  const old = open(0, 4, [5, 5], { week: 0, n: 4, have: 1 });
  assert.equal(old.doneIn(0), 4);
  old.lift({ x: 180, y: 0 });
  assert.equal(old.doneIn(0), 5);
});

test('two grown into the biggest at once count as two, in one report', () => {
  const reports = [];
  globalThis.KamekoSeason = { report: (game, stats) => reports.push(stats.biggest || 0) };
  try {
    const g = start();
    addPiece(g.jar, BIGGEST, 180, 318);           // resting on the two below
    for (const x of [70, 290]) addPiece(g.jar, BIGGEST - 1, x, JAR.h - RADII[BIGGEST - 1]);
    play(g, 1.2);
    assert.deepEqual([g.total, reports], [2, [2]]);
  } finally { delete globalThis.KamekoSeason; }
});
