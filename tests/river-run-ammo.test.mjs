// River Run's limited shots: the rules in games/river-run/ammo.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newAmmo, spend, pass, upgrade, pickUp, nextCrate, cratePlace,
  START_HOLD, MOST_HOLD, REFILL_SECONDS, CRATE_SHOTS, UPGRADE, GOLD_UPGRADE, GOLD_EVERY, CRATE_HALF
} from '../games/river-run/ammo.js';
import { rapidsRow } from '../games/river-run/trip.js';

const emptied = () => { const ammo = newAmmo(); while (spend(ammo)); return ammo; };

test('a run starts full, and an empty boat cannot shoot', () => {
  const ammo = newAmmo();
  let shots = 0;
  while (spend(ammo)) shots++;
  assert.equal(shots, START_HOLD);
  assert.equal(ammo.left, 0);
});

test('shots come back one at a time, at any frame rate, and never past full', () => {
  for (const fps of [30, 120]) {
    const ammo = emptied();
    for (let i = 0; i < fps * (REFILL_SECONDS + 0.5); i++) pass(ammo, 1 / fps);
    assert.equal(ammo.left, 1);
    for (let i = 0; i < fps * REFILL_SECONDS * 20; i++) pass(ammo, 1 / fps);
    assert.equal(ammo.left, START_HOLD);
  }
});

test('a crate gives shots up to full, a gold one makes more room, and so does a fork', () => {
  const ammo = emptied();
  pickUp(ammo, false);
  assert.equal(ammo.left, CRATE_SHOTS);
  pickUp(ammo, false);
  assert.equal(ammo.left, START_HOLD);
  pickUp(ammo, true);
  assert.deepEqual([ammo.left, ammo.hold], [START_HOLD + GOLD_UPGRADE, START_HOLD + GOLD_UPGRADE]);
  upgrade(ammo);
  assert.equal(ammo.hold, Math.min(MOST_HOLD, START_HOLD + GOLD_UPGRADE + UPGRADE));
  for (let i = 0; i < 9; i++) upgrade(ammo);
  assert.deepEqual([ammo.left, ammo.hold], [MOST_HOLD, MOST_HOLD]);
});

test('gold crates come only in Endless, until there is no more room', () => {
  const run = (endless, ammo = newAmmo()) => Array.from({ length: GOLD_EVERY * 2 }, () => nextCrate(ammo, endless)).filter(Boolean).length;
  assert.equal(run(false), 0);
  assert.equal(run(true), 2);
  assert.equal(run(true, { ...newAmmo(), hold: MOST_HOLD }), 0);
});

test('a crate can always be taken without touching what floats beside it', () => {
  let gap = 0, close = 0, placed = 0;
  for (let i = 0; i < 1000; i++) {
    const row = rapidsRow(gap); gap = row.gap;
    const things = i % 2 ? row.rocks.map(x => ({ x, half: 0.78 })) : [{ x: (Math.random() - 0.5) * 13.7, half: 1.6 }];
    const x = cratePlace(things);
    if (x === null) continue;
    placed++;
    const near = Math.min(...things.map(t => Math.abs(t.x - x) - t.half));
    // The boat is half a unit each side, and takes the crate from anywhere it overlaps it.
    assert.ok(near + CRATE_HALF > 0.5 && near >= 0.95, 'too close: ' + near);
    assert.ok(Math.abs(x) <= 6.4 + 1e-9);
    if (near < 1.1) close++;
  }
  assert.ok(placed > 950 && close > 300, `${close} of ${placed} beside something`);
});
