// River Run's VR controls: the arithmetic in games/river-run/vr-input.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stickAxis, pointedX, dragToX, pickTarget, leadDirection, buttonAt, fingerPress } from '../games/river-run/vr-input.js';

test('a resting thumbstick does not steer, and a full push steers fully', () => {
  assert.equal(stickAxis(0.1), 0);
  assert.equal(stickAxis(-0.15), 0);
  assert.equal(stickAxis(1), 1);
  assert.equal(stickAxis(-1), -1);
  assert.equal(stickAxis(undefined), 0);
  assert.ok(stickAxis(0.2) > 0 && stickAxis(0.2) < 0.1, 'no jump at the edge of the deadzone');
});

test('a held boat follows the hand: right on screen is -x in the river', () => {
  assert.equal(dragToX(2, 0.1, 0.1, 26), 2);
  assert.ok(dragToX(0, 0, 0.1, 26) < 0);
  assert.ok(dragToX(0, 0, -0.1, 26) > 0);
});

test('pointing picks the obstacle nearest the line, and nothing outside the angle', () => {
  const from = { x: 0, y: 4, z: -8 };
  const points = [{ x: 0, y: 0, z: 20 }, { x: 5, y: 0, z: 20 }];
  assert.equal(pickTarget(from, { x: 4.8, y: -4, z: 28 }, points, 7), 1);
  assert.equal(pickTarget(from, { x: 0, y: -4, z: 28 }, points, 7), 0);
  assert.equal(pickTarget(from, { x: -20, y: 0, z: 10 }, points, 7), -1);
  assert.equal(pickTarget(from, { x: 0, y: 0, z: 1 }, [], 7), -1);
});

test('a led shot meets an obstacle drifting down the river, at every game speed', () => {
  const from = { x: -3, y: -0.5, z: 1 };
  for (const drift of [0.1, 0.35]) {
    for (const start of [{ x: 6, y: -0.5, z: 25 }, { x: -7, y: -0.5, z: 10 }, { x: -3, y: -0.5, z: 38 }]) {
      const d = leadDirection(from, start, 0.4, drift);
      assert.ok(Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-9);
      let closest = Infinity;
      for (let t = 0; t < 300; t++) {
        closest = Math.min(closest, Math.hypot(
          from.x + d.x * 0.4 * t - start.x, from.z + d.z * 0.4 * t - (start.z - drift * t)));
      }
      assert.ok(closest < 0.4, `missed by ${closest} at drift ${drift}`);
    }
  }
});

test('no shot is aimed at something it could only meet beside or behind the boat', () => {
  assert.equal(leadDirection({ x: 0, y: 0, z: 1 }, { x: 7, y: 0, z: 1.5 }, 0.4, 0.35), null);
});

test('buttons are found by where they are drawn', () => {
  const buttons = [{ id: 'a', x: 0, y: 0, w: 10, h: 10 }, { id: 'b', x: 20, y: 0, w: 10, h: 10 }];
  assert.equal(buttonAt(buttons, 25, 5).id, 'b');
  assert.equal(buttonAt(buttons, 15, 5), null);
});

test('a fingertip presses once per push, and only from the front', () => {
  let armed = false;
  const presses = [];
  // Starts behind the panel, comes out, pushes in and stays, comes out, pushes again.
  for (const depth of [-0.05, 0.05, 0.01, 0.004, -0.01, 0.01, 0.004, 0.03, 0.0]) {
    const step = fingerPress(armed, depth);
    armed = step.armed;
    presses.push(step.pressed);
  }
  assert.deepEqual(presses, [false, false, false, true, false, false, false, false, true]);
});

test('the boat goes to the column a hand points at, and nowhere when it points away', () => {
  const hand = { x: 0, y: 3, z: -6 };
  // At the water 6 units ahead and 3 across.
  assert.ok(Math.abs(pointedX(hand, { x: 3, y: -3.5, z: 6 }, -0.5, 14) - 3) < 1e-9);
  // Level with the horizon: read at the far line, without a jump on the way there.
  assert.ok(Math.abs(pointedX(hand, { x: 0.1, y: 0, z: 1 }, -0.5, 14) - 2) < 1e-9);
  assert.ok(Math.abs(pointedX(hand, { x: 0.1, y: -0.0001, z: 1 }, -0.5, 14) - 2) < 1e-9);
  assert.equal(pointedX(hand, { x: 0, y: -1, z: 0 }, -0.5, 14), null);
  assert.equal(pointedX(hand, { x: 0, y: 0, z: -1 }, -0.5, 14), null);
});
