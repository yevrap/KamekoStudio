// Lamplighter's table, played without a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES } from '../games/lamplighter/places.js';
import { createTable, STEP, FLAME, BALLS, W } from '../games/lamplighter/table.js';
import { best, keep, nextPlace } from '../games/lamplighter/saves.js';

// The same numbers every time (mulberry32).
const seededRandom = seed => () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const place = id => PLACES.find(p => p.id === id);
const run = (t, seconds) => { for (let i = 0; i < seconds / STEP; i++) t.step(); };
// A lantern in play, put where the test wants it.
function throwAt(t, x, y, vx, vy, flame = FLAME) {
  t.drop();
  Object.assign(t.balls[0], { x, y, vx, vy, flame });
  return t.balls[0];
}
// Somebody who presses as the lantern reaches a flipper, and misses one in five.
function play(p, seed, presses = true) {
  const random = seededRandom(seed), t = createTable(p, undefined, random), until = [0, 0], next = [0, 0];
  while (!['won', 'over'].includes(t.state) && t.time < 400) {
    t.step();
    if (t.state === 'hang') { if (t.time % 2 < STEP) t.drop(); continue; }
    if (presses) [-1, 1].forEach((side, i) => {
      if (t.time > next[i] && t.balls.some(b => b.x * side > -0.3 && b.x * side < 2.6 && b.y < 3.5 && b.y > 1.2 && b.vy < 2)) {
        next[i] = t.time + 0.35;
        if (random() > 0.2) until[i] = t.time + 0.16;
      }
      t.flip(side, t.time < until[i]);
    });
  }
  return t;
}

test('every place can be won, and not by doing nothing', () => {
  for (const p of PLACES) {
    const games = [1, 2, 3, 4, 5, 6].map(seed => play(p, seed));
    assert.ok(games.some(t => t.state === 'won'), p.id + ' was never won');
    assert.ok(games.every(t => t.state !== 'play'), p.id + ' never ended');
    const idle = play(p, 7, false);
    assert.equal(idle.state, 'over', p.id + ' without a press');
    assert.equal(idle.lit(), 0, p.id + ' lit something by itself');
  }
});

test('the lantern never leaves the table through a wall', () => {
  for (const p of PLACES) {
    const t = createTable(p, undefined, seededRandom(3));
    for (let i = 0; i < 60; i++) {
      if (t.state === 'over' || t.state === 'won') break;
      if (t.state === 'hang') t.drop();
      Object.assign(t.balls[0], { x: 0, y: 7.2, vx: Math.cos(i) * 33, vy: Math.abs(Math.sin(i)) * 33 });
      for (let k = 0; k < 480 && t.state === 'play'; k++) {
        t.step();
        for (const b of t.balls) assert.ok(Math.abs(b.x) <= W && b.y <= 18, `${p.id}: ${b.x}, ${b.y}`);
      }
    }
  }
});

test('only a burning lantern lights things, and a moving flipper sets it burning', () => {
  const t = createTable(place('lane')), lamp = t.things[0];
  const b = throwAt(t, lamp.x, lamp.y + 2, 0, -8, 0);
  run(t, 0.3);
  assert.equal(lamp.lit, false);
  Object.assign(b, { x: lamp.x, y: lamp.y + 2, vx: 0, vy: -8, flame: 1 });
  run(t, 0.3);
  assert.equal(lamp.lit, true);

  Object.assign(b, { x: -1.6, y: 3.2, vx: 0, vy: -3, flame: 0 });
  run(t, 0.05);
  assert.equal(b.flame, 0, 'a flipper at rest');
  t.flip(-1, true);
  run(t, 0.1);
  assert.ok(b.flame > 0 && b.vy > 5, 'the flipper should send it up, burning');
});

test('a press a little late or a little early still strikes, and a flipper held up does not', () => {
  const at = (x, y, vy, before, side = -1) => {
    const t = createTable(place('lane')), b = throwAt(t, x, y, 0, vy, 0);
    if (before !== null) { Object.assign(b, { x: 0, y: 9, vy: 0 }); t.flip(side, true); run(t, before); Object.assign(b, { x, y, vx: 0, vy, flame: 0 }); } else t.flip(side, true);
    run(t, 0.15);
    return b.flame > 0 && b.vy > 5;
  };
  assert.ok(at(-1.2, 1.7, -14, null), 'late: it is already under the left flipper');
  assert.ok(at(0, 2, -14, null) && at(0, 2, -14, null, 1), 'late, in the middle: either flipper reaches it');
  assert.ok(!at(-1.2, 0.3, -14, null), 'much too late');
  assert.ok(at(-1.2, 4.3, -10, 0.1), 'early: the flipper has just come up');
  assert.ok(!at(-1.2, 4.3, -10, 0.6), 'a flipper held up strikes nothing');
});

test('each place has its own thing', () => {
  let t = createTable(place('pond'));
  let b = throwAt(t, t.pond.x, t.pond.y + 0.5, 0, 0);
  run(t, 0.02);
  assert.equal(b.flame, 0, 'water puts it out');

  t = createTable(place('wells'));
  const [one, two] = t.wells;
  b = throwAt(t, one.x, one.y, 3, 0);
  run(t, STEP * 2);
  assert.ok(Math.hypot(b.x - two.x, b.y - two.y) < 0.5, 'out of the other well');

  t = createTable(place('bell'));
  throwAt(t, t.bell.x, t.bell.y + 1.5, 0, -8);
  run(t, 0.2);
  assert.equal(t.lit(), 1, 'the bell lights one thing');

  t = createTable(place('fair'));
  const tent = t.things.find(x => x.kind === 'tent');
  throwAt(t, tent.x, tent.y + 2, 0, -8);
  run(t, 0.2);
  assert.equal(t.balls.length, 3, 'the tent holds two more lanterns');
});

test('a lantern lost at once comes back once, then it counts', () => {
  const t = createTable(place('lane'));
  const lose = age => { throwAt(t, 0, 0.5, 0, -5); t.balls[0].age = age; run(t, 0.5); };
  lose(1); assert.equal(t.left, BALLS);
  lose(1); assert.equal(t.left, BALLS - 1);
  lose(20); lose(20);
  assert.equal(t.state, 'over');
});

test('one hand moves the flipper the lantern is coming to', () => {
  const t = createTable(place('lane')), b = throwAt(t, -1.5, 8, 0, -4);
  assert.equal(t.nearest(), -1);
  b.x = 1.5;
  assert.equal(t.nearest(), 1);
});

test('the most lanterns left are kept, and the next place is the first dark one', () => {
  const saved = new Map(), storage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  assert.equal(nextPlace(best(storage)), 0);
  keep('lane', 2, storage); keep('lane', 1, storage);
  assert.deepEqual(best(storage), { lane: 2 });
  assert.equal(nextPlace(best(storage)), 1);
  saved.set('lamplighter_best', 'broken');
  assert.deepEqual(best(storage), {});
});

test('sound is off until the player turns it on', async () => {
  const { isMuted } = await import('../games/lamplighter/sfx.js');
  assert.equal(isMuted(), true);
});
