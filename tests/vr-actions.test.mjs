import test from 'node:test';
import assert from 'node:assert/strict';
import { createActions } from '../shared/vr/actions.js';

const button = pressed => ({ pressed });
const controller = (x = 0, y = 0, down = []) => ({
  targetRayMode: 'tracked-pointer',
  gamepad: { axes: [0, 0, x, y], buttons: Array.from({ length: 6 }, (_, i) => button(down.includes(i))) }
});
const hand = (down = []) => ({
  targetRayMode: 'tracked-pointer', hand: {},
  gamepad: { axes: [], buttons: Array.from({ length: 10 }, (_, i) => button(down.includes(i))) }
});
// The same source object is reused from frame to frame, as a headset does.
const become = (source, next) => Object.assign(source, { gamepad: next.gamepad });

test('a thumbstick flick turns once, until the stick is centered again', () => {
  const read = createActions();
  const c = controller(1, 0);
  assert.equal(read([c])[0].turn, 1);
  assert.equal(read([c])[0].turn, 0);
  become(c, controller());
  assert.equal(read([c])[0].turn, 0);
  become(c, controller(-1, 0));
  assert.equal(read([c])[0].turn, -1);
});

test('holding the stick forward aims, and letting it go ends the aim', () => {
  const read = createActions();
  const c = controller(0.1, -1);
  assert.equal(read([c])[0].stickForward, true);
  become(c, controller(0.6, -0.6));
  assert.equal(read([c])[0].stickForward, true, 'drifting sideways keeps the aim');
  assert.equal(read([c])[0].turn, 0);
  become(c, controller());
  assert.equal(read([c])[0].stickForward, false);
});

test('a hand turns with a thumb swipe and aims with a tap, once each', () => {
  const read = createActions();
  const h = hand([5]);
  assert.equal(read([h])[0].turn, -1);
  assert.equal(read([h])[0].turn, 0);
  become(h, hand([6]));
  assert.equal(read([h])[0].turn, 1);
  become(h, hand([9]));
  assert.equal(read([h])[0].tap, true);
  become(h, hand([8]));
  assert.equal(read([h])[0].stepBack, true);
});

test('select is the trigger or a pinch, and grab is the grip', () => {
  const read = createActions();
  const [c, h] = read([controller(0, 0, [0, 1]), hand([0])]);
  assert.equal(c.select && c.grab, true);
  assert.equal(h.select, true);
  assert.equal(h.isHand, true);
});

test('B or Y asks for the menu once per press, and a hand never does', () => {
  const read = createActions();
  const c = controller(0, 0, [5]);
  assert.equal(read([c])[0].menu, true);
  assert.equal(read([c])[0].menu, false);
  become(c, controller());
  read([c]);
  become(c, controller(0, 0, [5]));
  assert.equal(read([c])[0].menu, true);
  assert.equal(read([hand([5])])[0].menu, false);
});
