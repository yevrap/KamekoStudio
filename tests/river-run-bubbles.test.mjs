// River Run's bubbles (games/river-run/bubbles.js) and the small surprises kept in shared/finds.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newRide, rideOver, nextVisitor, VISITORS, VISIT_EVERY, NOTES } from '../games/river-run/bubbles.js';
import { FINDS, found, finds, SAVE_KEY } from '../shared/finds.js';

const box = (data = {}) => ({ getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data });
const rideOut = (ride, n) => Array.from({ length: n }, () => rideOver(ride)).filter(Boolean);

test('the notes climb, and then a visitor is due', () => {
  const ride = newRide();
  assert.deepEqual(rideOut(ride, VISIT_EVERY - 1), NOTES);
  assert.equal(ride.due, false);
  rideOver(ride);
  assert.equal(ride.due, true);
  assert.equal(nextVisitor(ride), 'fish');
  assert.equal(ride.due, false);
  assert.deepEqual(rideOut(ride, VISIT_EVERY), NOTES);
});

test('earlier runs count: someone new comes first, and nobody comes twice in a row', () => {
  const ride = newRide(6000, ['fish']);
  assert.deepEqual([nextVisitor(ride), nextVisitor(ride)], ['bigBubbles', 'ducks']);
  let last = 'ducks';
  for (let i = 0; i < 50; i++) {
    const id = nextVisitor(ride, () => i / 50);
    assert.notEqual(id, last);
    assert.notEqual(id, 'whale');
    last = id;
  }
});

test('a surprise is kept once, with when it was first seen, and unknown ones are ignored', () => {
  const storage = box();
  found('river-ducks', storage, 200);
  found('river-fish', storage, 100);
  found('river-ducks', storage, 300);
  found('nonsense', storage, 1);
  assert.deepEqual(finds(storage).map(f => [f.id, f.when]), [['river-fish', 100], ['river-ducks', 200]]);
  for (const bad of ['{', '[]', 'null']) assert.deepEqual(finds(box({ [SAVE_KEY]: bad })), []);
});

test('two devices keep the surprises of both', async () => {
  const { combine } = await import('data:text/javascript;base64,' + readFileSync(new URL('../shared/saves.js', import.meta.url)).toString('base64'));
  const out = combine({ [SAVE_KEY]: '{"river-fish":5}' }, { [SAVE_KEY]: '{"river-fish":3,"durak-fan":9}' });
  assert.deepEqual(JSON.parse(out[SAVE_KEY]), { 'river-fish': 3, 'durak-fan': 9 });
});

test('every visitor on the river is on the list', () => {
  const listed = FINDS.map(f => f.id);
  for (const { id } of VISITORS) assert.ok(listed.includes('river-' + id), id);
  assert.equal(new Set(listed).size, listed.length);
});
