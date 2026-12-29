// River Run's trip to the sea: the rules in games/river-run/trip.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newTrip, stretchOf, forkAhead, runClock, takeFork, progress, routeId, riverPace, islandEdge,
  rapidsRow, slide, clearLane, readSaved, STRETCHES, REWARDS, STRETCH_SECONDS, STRETCH_COUNT, ROUTE_COUNT
} from '../games/river-run/trip.js';

test('a trip is three stretches, and every fork offers two different rewards and two different stretches', () => {
  const routes = new Set(), offered = new Set();
  for (let i = 0; i < 200; i++) {
    const trip = newTrip(1);
    assert.equal(stretchOf(trip), 'woods');
    while (forkAhead(trip)) {
      const { left, right } = forkAhead(trip);
      assert.notEqual(left.stretch, right.stretch);
      assert.notEqual(left.reward, right.reward);
      for (const { reward } of [left, right]) { assert.ok(REWARDS[reward]); offered.add(reward); }
      assert.ok(STRETCHES[left.stretch] && STRETCHES[right.stretch]);
      takeFork(trip, i % 2 ? 'left' : 'right');
    }
    assert.equal(trip.route.length, STRETCH_COUNT);
    routes.add(routeId(trip));
  }
  assert.equal(routes.size, ROUTE_COUNT);
  assert.equal(offered.size, Object.keys(REWARDS).length);
});

test('the clock rings once, and progress only goes forward', () => {
  const trip = newTrip(1);
  let rings = 0, last = 0;
  for (let i = 0; i < STRETCH_SECONDS * 60 + 200; i++) {
    if (runClock(trip, 1 / 60)) rings++;
    assert.ok(progress(trip) >= last);
    last = progress(trip);
  }
  assert.equal(rings, 1);
  assert.ok(Math.abs(last - 1 / 3) < 1e-9);
  takeFork(trip, 'left');
  assert.ok(Math.abs(progress(trip) - 1 / 3) < 1e-9);
});

test('later rivers are faster, up to a limit', () => {
  assert.equal(riverPace(1), 1);
  assert.ok(riverPace(2) > 1 && riverPace(3) > riverPace(2));
  assert.equal(riverPace(100), 1.6);
});

test('the island keeps the boat out, and only where it is', () => {
  assert.equal(islandEdge(7), 0);
  assert.equal(islandEdge(-20), 0);
  assert.equal(islandEdge(0), 2.1);
});

test('every row in the rapids has a gap the boat fits through, within reach of the last one', () => {
  let gap = 0;
  for (let i = 0; i < 500; i++) {
    const row = rapidsRow(gap);
    assert.ok(Math.abs(row.gap - gap) <= 5.5 && Math.abs(row.gap) <= 5);
    assert.ok(row.rocks.length >= 4);
    // A rock is at most 0.78 across from its middle, and the boat half a unit.
    assert.ok(row.rocks.every(x => Math.abs(x - row.gap) > 0.78 + 0.5 + 1));
    gap = row.gap;
  }
});

test('on ice the boat overshoots, then settles where it is steered, at any frame rate', () => {
  for (const step of [0.5, 1]) {
    let x = 0, speed = 0, farthest = 0;
    for (let t = 0; t < 200; t += step) { ({ x, speed } = slide(x, speed, 3, step)); farthest = Math.max(farthest, x); }
    assert.ok(farthest > 3.1 && farthest < 4.5, 'farthest ' + farthest);
    assert.ok(Math.abs(x - 3) < 0.05);
  }
});

test('Watch Mode stays put on clear water and leaves the way of a rock', () => {
  assert.equal(clearLane(0, []), 0);
  const lane = clearLane(0, [{ x: 0, dz: 10, half: 0.6 }]);
  assert.ok(Math.abs(lane) >= 1.5 && Math.abs(lane) < 4);
});

test('Watch Mode goes for a crate on clear water, and leaves one behind a rock', () => {
  const crate = { x: 3, dz: 10 };
  assert.ok(Math.abs(clearLane(0, [], [crate]) - 3) < 0.5);
  assert.equal(clearLane(0, [{ x: 1.5, dz: 9, half: 0.6 }], [crate]), clearLane(0, [{ x: 1.5, dz: 9, half: 0.6 }]));
});

test('damaged saves start over instead of breaking the game', () => {
  assert.deepEqual(readSaved(null, null), { river: 1, routes: [] });
  assert.deepEqual(readSaved('oops', '{bad'), { river: 1, routes: [] });
  assert.deepEqual(readSaved('4', '["ice-marsh","nowhere",3]'), { river: 4, routes: ['ice-marsh'] });
});
