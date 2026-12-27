import test from 'node:test';
import assert from 'node:assert/strict';
import { readSticks, lowMotion, isLowMotion, DEFAULT_MOVING, MOVING, snapTo } from '../shared/3d/moving.js';
import { groundAt, groundToward, canStand, HALL } from '../shared/3d/town.js';

const both = (left, right) => [{ hand: 'left', ...left }, { hand: 'right', ...right }];
const still = { x: 0, y: 0 };

test('with two controllers one stick walks and the other turns, and they can be swapped', () => {
  const walk = readSticks(both({ x: 0, y: -1 }, still), DEFAULT_MOVING);
  assert.equal(walk.ahead, 1);
  assert.equal(walk.turn, 0);
  assert.equal(readSticks(both(still, { x: 1, y: 0 }), DEFAULT_MOVING).turn, 1);
  assert.equal(readSticks(both({ x: 1, y: 0 }, still), DEFAULT_MOVING).side, 1);
  const swapped = { ...DEFAULT_MOVING, stick: 'right' };
  assert.equal(readSticks(both(still, { x: 0, y: -1 }), swapped).ahead, 1);
  assert.equal(readSticks(both({ x: -1, y: 0 }, still), swapped).turn, -1);
});

test('one controller walks and turns, in either hand', () => {
  for (const hand of ['left', 'right']) {
    assert.equal(readSticks([{ hand, x: 0, y: -1 }], DEFAULT_MOVING).ahead, 1);
    const turn = readSticks([{ hand, x: -1, y: 0 }], DEFAULT_MOVING);
    assert.deepEqual([turn.turn, turn.side, Math.abs(turn.ahead)], [-1, 0, 0]);
  }
});

test('a stick near its middle does nothing, and no stick slides you when you hop or point', () => {
  const rest = readSticks(both({ x: 0.1, y: 0.1 }, { x: 0.1, y: 0 }), DEFAULT_MOVING);
  assert.equal(Math.abs(rest.ahead) + Math.abs(rest.side) + Math.abs(rest.turn), 0);
  for (const move of ['hop', 'point']) assert.equal(readSticks(both({ x: 0, y: -1 }, still), { ...DEFAULT_MOVING, move }).ahead, 0);
});

test('low motion goes on and off, and leaves the other choices alone', () => {
  const mine = { ...DEFAULT_MOVING, height: 'seated', stick: 'right' };
  const low = lowMotion(mine, true);
  assert.ok(isLowMotion(low));
  assert.equal(low.height, 'seated');
  assert.deepEqual(lowMotion(low, false), mine);
  for (const { key, options } of MOVING) assert.ok(options.some(o => o[0] === low[key]), key);
});

test('pointing finds open ground, and not through a house, the arcade’s wall or the sky', () => {
  const from = { x: 0, y: 1.3, z: 2 };
  const to = (x, z) => {
    const d = [x - from.x, -from.y, z - from.z], length = Math.hypot(...d);
    return { x: d[0] / length, y: d[1] / length, z: d[2] / length };
  };
  const spot = groundAt(from, to(1, 0));
  assert.ok(spot.ok && Math.hypot(spot.x - 1, spot.z) < 0.01);
  assert.ok(canStand(spot.x, spot.z));
  assert.ok(groundAt(from, to(0, HALL.z + 6 - 1.5)).ok, 'through the arcade’s door');
  assert.ok(!groundAt(from, to(-7, -10)).ok, 'through the arcade’s front');
  assert.ok(!groundAt(from, to(-13.5, -1)).ok, 'into a house');
  assert.ok(!groundAt(from, { x: 0, y: 0.2, z: -1 }).ok, 'at the sky');
});

test('a bare hand finds the nearest place without pointing straight at it, and keeps it when it shakes', () => {
  const origin = { x: 0, y: 1.3, z: 0 };
  const places = [-2, 2].map(x => ({ x, aim: { x, y: 1.3, z: -8 } }));
  const way = x => { const l = Math.hypot(x, 8); return { x: x / l, y: 0, z: -8 / l }; };
  assert.equal(snapTo(places, origin, way(1)), places[1]);
  assert.equal(snapTo(places, origin, way(-0.7)), places[0]);
  assert.equal(snapTo(places, origin, way(-0.1), places[1]), places[1], 'let go of the place it was on');
  assert.equal(snapTo(places, origin, { x: 1, y: 0, z: 0 }), null);
});

test('a bare hand pointing at the horizon still goes that way', () => {
  const spot = groundToward({ x: 0, y: 1.3, z: 5 }, { x: 0, y: 0.05, z: -1 });
  assert.ok(spot.ok && spot.z < 0 && canStand(spot.x, spot.z));
  assert.ok(!groundToward({ x: 0, y: 1.3, z: 5 }, { x: 0, y: 1, z: 0 }).ok, 'pointing straight up');
});
