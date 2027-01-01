// Drop & Merge (games/drop-merge): joining, the biggest piece, a full jar, and saving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JAR, RADII, BIGGEST, newJar, addPiece, stepJar, pickPiece, pickNext, jarFor, lowest, dropPiece, touched, isRare, SHAPES as OTHERS, partsOf, landing } from '../games/drop-merge/rules.js';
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

test('the aim shows where a circle really lands, and the one it would join', () => {
  const g = start();
  g.held = 1;
  g.press({ x: 200, y: 0 });
  assert.deepEqual([g.target().y, g.target().hits], [JAR.h - RADII[1], []]);
  const under = addPiece(g.jar, 1, 180, JAR.h - RADII[1]);
  play(g, 1);
  const to = g.target();
  assert.deepEqual(to.hits, [under]);
  assert.ok(Math.abs(Math.hypot(to.x - under.x, to.y - under.y) - 2 * RADII[1]) < 0.5);
  g.held = 2;
  assert.deepEqual(g.target().hits, []);
  // Dropped, that is where it touches.
  const { y } = g.target();
  g.lift({ x: 200, y: 0 });
  const p = g.jar.pieces[1];
  for (let i = 0; i < 90 && Math.hypot(p.x - under.x, p.y - under.y) > p.r + under.r + 0.5; i++) g.update(1 / 60);
  assert.ok(Math.abs(p.y - y) < 12, `${p.y} is not near ${y}`);
});

test('nothing moves in a game nobody touches', () => {
  const g = start();
  assert.ok(g.busy());
  play(g, 8);
  assert.equal(g.busy(), false);
  g.move({ x: 100, y: 0 });
  assert.ok(g.busy());
});

const SHAPES = ['plain', ...OTHERS];
test('a week starts with the straight jar and has all the others before one comes back', () => {
  for (let week = 0; week < 20; week++) {
    const jars = Array.from({ length: 10 }, (_, n) => jarFor(week, n));
    assert.equal(jars[0], 'plain');
    assert.deepEqual(new Set(jars), new Set(SHAPES));
    assert.notEqual(jarFor(week, 1), jarFor(week + 1, 1));
  }
});

test('in every jar the pile stays inside, comes to rest, and so it does while the jar changes shape', () => {
  for (const from of SHAPES) for (const to of SHAPES) {
    const jar = newJar({ shape: from, want: from });
    const inside = () => jar.pieces.forEach(p => {
      assert.ok(p.x >= p.r - 1 && p.x <= JAR.w - p.r + 1 && p.y - lowest(jar, p.x, p.r) < 3, `${from} to ${to}`);
    });
    for (let i = 0; i < 24; i++) { dropPiece(jar, i % 5, 40 + i * 83 % 280); step(jar, 0.4); inside(); }
    jar.want = to;
    for (let i = 0; i < 240; i++) { stepJar(jar); inside(); }
    assert.deepEqual([jar.shape, jar.amount], [to, 1]);
    for (let i = 0; i < 1200 && jar.still < 1; i++) stepJar(jar);
    assert.ok(jar.still >= 1, `${from} to ${to} never rests`);
  }
});

test('a sloping floor rolls a circle down, and the peg turns it aside', () => {
  const slope = newJar({ shape: 'slope', want: 'slope' }), peg = newJar({ shape: 'peg', want: 'peg' });
  dropPiece(slope, 1, 60);
  step(slope, 5);
  assert.ok(slope.pieces[0].x > JAR.w - RADII[1] - 3);
  dropPiece(peg, 1, 180);
  step(peg, 3);
  assert.ok(Math.abs(peg.pieces[0].x - 180) > 16);
  assert.ok(peg.pieces[0].y > JAR.h - RADII[1] - 2);
});

test('finishing a level changes the jar and keeps the pile', () => {
  const g = createGame(createEffects(45));
  g.today = () => 0;
  g.load(null, {});
  addPiece(g.jar, 3, 100, 450);
  g.count(g.goal.kind, g.goal.need);
  play(g, 3);
  assert.equal(g.jar.shape, jarFor(0, 1));
  assert.equal(g.jar.pieces.length, 1);
  const again = createGame(createEffects(45));
  again.today = () => 0;
  again.weeks = g.weeks;
  again.load(JSON.parse(JSON.stringify(g.save())), {});
  assert.equal(again.jar.shape, jarFor(0, 1));
});

test('the one with every color joins with whatever it touches first', () => {
  const jar = newJar(), other = addPiece(jar, 3, 180, JAR.h - RADII[3]);
  assert.deepEqual(touched(jar, 'wild', 180), [other]);
  dropPiece(jar, 'wild', 180);
  assert.equal(step(jar, 2).filter(e => e.type === 'merge').length, 1);
  assert.deepEqual(jar.pieces.map(p => p.level), [4]);
});

test('the spiky one pops exactly the small ones the aim showed', () => {
  const jar = newJar();
  addPiece(jar, 4, 60, JAR.h - RADII[4]);
  addPiece(jar, 1, 180, JAR.h - RADII[1]);
  addPiece(jar, 0, 230, JAR.h - RADII[0]);
  addPiece(jar, 2, 320, JAR.h - RADII[2]);
  step(jar, 1);
  const shown = touched(jar, 'pop', 190).map(p => p.level).sort();
  assert.deepEqual(shown, [0, 1]);
  dropPiece(jar, 'pop', 190);
  const popped = step(jar, 2).filter(e => e.type === 'pop').flatMap(e => e.hit.map(p => p.level)).sort();
  assert.deepEqual(popped, shown);
  assert.deepEqual(jar.pieces.map(p => p.level).sort(), [2, 4]);
});

test('the heavy one goes to the bottom through anything, pops small ones, and leaves', () => {
  const jar = newJar();
  addPiece(jar, 4, 170, JAR.h - RADII[4]);
  addPiece(jar, 5, 180, 270);
  addPiece(jar, 1, 175, 150);
  dropPiece(jar, 'heavy', 180);
  const events = step(jar, 5);
  assert.equal(events.filter(e => e.type === 'thump').length, 1);
  assert.deepEqual(jar.pieces.map(p => p.level).sort(), [4, 5]);
});

test('a rare one comes about once in twelve, never two in sight, and a new kind of save is read back', () => {
  let rare = 0;
  for (let i = 0; i < 12000; i++) rare += isRare(pickNext([0, 1]));
  assert.ok(rare > 800 && rare < 1200, String(rare));
  for (let i = 0; i < 300; i++) assert.ok(!isRare(pickNext(['wild', 1])));
  const g = start();
  g.held = 'wild';
  assert.match(g.hint(), /Joins with any color/);
  const again = start(JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.held, 'wild');
  assert.match(again.hint(), /Joins with any color/, 'said every time');
  assert.ok(!isRare('toString') && !isRare(2));
});

test('a circle at rest on a slope or the side of a bowl rolls down', () => {
  for (const shape of ['slope', 'bowl']) for (const level of [0, 1, 3]) for (const x of [90, 130, 250]) {
    const jar = newJar({ shape, want: shape });
    const p = addPiece(jar, level, x, lowest(jar, x, RADII[level]));
    for (let i = 0; i < 600 && jar.still < 1; i++) stepJar(jar);
    const low = shape === 'bowl' ? JAR.w / 2 : JAR.w - RADII[level];
    assert.ok(Math.abs(p.x - low) < 12, `${shape}: size ${level} from ${x} stopped at ${Math.round(p.x)}`);
  }
});

test('a circle held up on a slope rolls on once what held it is gone', () => {
  const jar = newJar({ shape: 'slope', want: 'slope' });
  const put = (level, x) => addPiece(jar, level, x, lowest(jar, x, RADII[level]));
  const red = put(1, 43), blue = put(0, 92);
  put(3, 151); put(4, 250);
  step(jar, 6);
  const before = red.x;
  jar.pieces = jar.pieces.filter(p => p !== blue);
  jar.still = 0;
  step(jar, 4);
  const next = jar.pieces.find(p => p.level === 3);
  assert.ok(red.x > before + 20 && Math.hypot(next.x - red.x, next.y - red.y) < next.r + red.r + 2);
});

test('after a drop nothing in the preview jumps: not the outline, the next one or those waiting', () => {
  for (const x of [60, 180, 300]) {
    const g = start();
    g.held = 0; g.queue = [1, 2];
    for (const [level, at] of [[3, 60], [4, 180], [2, 290]]) addPiece(g.jar, level, at, JAR.h - RADII[level]);
    play(g, 2);
    g.press({ x, y: 0 });
    play(g, 1);
    g.lift({ x, y: 0 });
    let last = null;
    for (let i = 0; i < 180; i++) {
      g.update(1 / 60);
      const now = { to: g.target(), hand: g.inHand(), wait: g.waiting() };
      if (i < 5) assert.equal(now.to.ready, 0);
      if (last) {
        if (now.to.ready) assert.ok(Math.abs(now.to.y - last.to.y) < 16, `outline ${last.to.y} to ${now.to.y} at ${i}`);
        assert.ok(Math.hypot(now.hand.x - last.hand.x, now.hand.y - last.hand.y) < 30);
        now.wait.forEach((p, k) => assert.ok(!p.seen || Math.abs(p.x - last.wait[k].x) < 5 || p.seen < 0.2));
      }
      last = now;
    }
    assert.deepEqual([last.to.ready, last.hand.x, last.hand.r], [1, x, RADII[1]]);
  }
});

test('the aim shows where a circle first touches, whatever stands in the jar', () => {
  for (const shape of SHAPES) for (const sway of [0, 1]) for (let level = 0; level < 3; level++) for (let x = RADII[level]; x <= JAR.w - RADII[level]; x += 7) {
    const jar = newJar({ shape, want: shape, sway, landed: sway });
    const { y } = landing(jar, level, x), p = dropPiece(jar, level, x);
    let last = p.y;
    for (let i = 0; i < 200 && p.free; i++) { last = p.y; stepJar(jar); }
    // It falls up to 18 in one step, so it touched between the last two.
    assert.ok(y > last - 2 && y < last + 20, `${shape} at ${x}: aimed at ${y}, touched after ${last}`);
  }
});

test('a rocking floor and a wheel move once for each circle that lands, and rest in between', () => {
  for (const shape of ['rocker', 'wheel']) {
    const jar = newJar({ shape, want: shape }), look = () => JSON.stringify([partsOf(jar), lowest(jar, 0), lowest(jar, JAR.w)]);
    const first = look();
    step(jar, 2);
    assert.equal(look(), first, 'nothing moves before a drop');
    const p = dropPiece(jar, 0, 330);
    while (p.free) { assert.equal(look(), first, 'nothing moves while it falls'); stepJar(jar); }
    step(jar, 2);
    const second = look();
    assert.notEqual(second, first);
    step(jar, 6);
    assert.equal(look(), second);
    assert.ok(jar.still > 1, 'an idle game has nothing to draw');
    dropPiece(jar, 1, 40);
    step(jar, 3);
    assert.equal(look(), first);
  }
});

test('no circle gets stuck above the floor of an empty jar', () => {
  for (const shape of SHAPES) for (let level = 0; level < BIGGEST; level++) for (let x = RADII[level]; x <= JAR.w - RADII[level]; x += 11) {
    // The cross can hold a small one until it turns.
    if (shape === 'wheel' && Math.abs(x - 180) < 100) continue;
    const jar = newJar({ shape, want: shape });
    const p = addPiece(jar, level, x, -RADII[level]);
    step(jar, 6);
    assert.ok(p.y > 300, `${shape}: a circle of size ${level} from ${x} stopped at ${p.y}`);
  }
});

test('a rare circle pops only what was ringed when you let go, however the pile moves', () => {
  let popped = 0;
  for (const kind of ['pop', 'heavy']) for (const shape of SHAPES) for (let n = 0; n < 6; n++) {
    const jar = newJar({ shape, want: shape });
    for (let i = 0; i < 12; i++) { dropPiece(jar, (i * 5 + n) % 3, 30 + (i * 97 + n * 41) % 300); step(jar, 0.45); }
    const x = 40 + n * 55, ringed = touched(jar, kind, x), was = new Set(ringed);
    const p = dropPiece(jar, kind, x);
    for (let i = 0; i < 300 && jar.pieces.includes(p); i++) {
      const before = jar.pieces;
      for (const e of stepJar(jar)) if (e.type === 'pop') for (const h of e.hit) {
        const o = before.find(q => q.level === h.level && Math.hypot(q.x - h.x, q.y - h.y) < 0.01);
        assert.ok(was.has(o), `${kind} in ${shape} popped one with no ring`);
        popped++;
      }
    }
    assert.ok(!jar.pieces.includes(p), 'it leaves');
    assert.ok(!ringed.some(o => o.level <= 2 && jar.pieces.includes(o)), 'none with a ring stays');
  }
  assert.ok(popped > 100);
});

test('while you hold a star or an arrow, what it cannot pop fades, and the words name what it can', () => {
  for (const kind of ['pop', 'heavy']) {
    const g = start({ pieces: [0, 1, 2, 3, 4, 5].map(n => [n, 40 + n * 50, 440]), held: kind, queue: [0, 1] });
    play(g, 1);
    for (const p of g.jar.pieces) assert.equal(g.clear(p) === 1, p.level <= 2, `${kind} over size ${p.level}`);
    assert.match(g.hint(), /blue, pink and yellow/);
    g.lift({ x: 180, y: 0 });
    g.update(1 / 60);
    assert.ok(g.jar.pieces.filter(p => p.level > 2).every(p => g.clear(p) < 1), 'still while it falls');
    play(g, 5);
    assert.ok(g.jar.pieces.every(p => g.clear(p) === 1), 'and back after');
  }
  const g = start({ pieces: [[5, 180, 400]], held: 'wild', queue: [0, 1] });
  play(g, 1);
  assert.equal(g.clear(g.jar.pieces[0]), 1, 'the one of every color joins with any');
});
