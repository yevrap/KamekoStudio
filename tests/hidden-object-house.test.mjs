// Clearing the house in Hidden Object: the rules in games/hidden-object/house.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOMS, THINGS_IN_ALL, START_MS, WRONG_MS, START_HINTS, CROWD, PERKS, housePace, newHouse, roomOf, listOf, leftOf,
  crowdOf, find, wrongTap, pass, useHint, offer, enterNext, progress, readHouse
} from '../games/hidden-object/house.js';
import { allPossibleItems } from '../games/hidden-object/constants.js';

const NAMES = allPossibleItems.map(item => item.name);

test('a house can be cleared to the end, and nothing is looked for twice', () => {
  const house = newHouse(1, NAMES), seen = [];
  for (;;) {
    let last;
    assert.equal(listOf(house).length, roomOf(house).things);
    for (const name of [...listOf(house)]) { seen.push(name); last = find(house, name); }
    if (last === 'house') break;
    assert.equal(last, 'room');
    enterNext(house, offer(house)[0]);
  }
  assert.equal(house.at, ROOMS.length - 1);
  assert.equal(new Set(seen).size, THINGS_IN_ALL);
  assert.deepEqual(progress(house), ROOMS.map(() => 1));
});

test('only what is on this room’s list counts, once', () => {
  const house = newHouse(1, NAMES), [first] = listOf(house), later = house.lists[1][0];
  assert.equal(find(house, later), null);
  assert.equal(find(house, first), 'more');
  assert.equal(find(house, first), null);
  assert.equal(leftOf(house).length, ROOMS[0].things - 1);
  assert.equal(progress(house)[0], 1 / ROOMS[0].things);
});

test('one clock runs for the whole house, and a wrong tap costs some of it', () => {
  const house = newHouse(1, NAMES);
  assert.equal(pass(house, 1000), false);
  assert.equal(wrongTap(house), WRONG_MS);
  assert.equal(house.msLeft, START_MS - 1000 - WRONG_MS);
  const before = house.msLeft;
  enterNext(house, 'hints');
  assert.ok(house.msLeft > before);
  assert.equal(pass(house, 1e6), true);
  assert.equal(house.msLeft, 0);
});

test('what is taken along does what it says', () => {
  const base = newHouse(1, NAMES), house = newHouse(1, NAMES);
  enterNext(base, 'hints'); enterNext(house, 'time');
  assert.equal(house.msLeft - base.msLeft, 15000);
  assert.deepEqual([base.hints, house.hints], [START_HINTS + 2, START_HINTS]);
  enterNext(house, 'steady');
  assert.equal(wrongTap(house), 0);
  enterNext(house, 'tidy');
  assert.equal(crowdOf(house), CROWD - 6);
  for (let i = 0; i < 100; i++) {
    const [a, b] = offer(house);
    assert.ok(a !== b && !PERKS[a].once && !PERKS[b].once, 'what lasts was offered again');
  }
});

test('hints run out', () => {
  const house = newHouse(1, NAMES);
  for (let i = 0; i < START_HINTS; i++) assert.ok(useHint(house));
  assert.equal(useHint(house), false);
  assert.equal(house.hints, 0);
});

test('later houses are faster and give less time, up to a limit', () => {
  assert.equal(housePace(1), 1);
  assert.ok(housePace(3) > housePace(2) && housePace(100) === 1.6);
  const first = newHouse(1, NAMES), tenth = newHouse(10, NAMES);
  enterNext(first, 'hints'); enterNext(tenth, 'hints');
  assert.ok(tenth.msLeft < first.msLeft && tenth.msLeft > START_MS + 12000);
});

test('a damaged save starts at the first house', () => {
  assert.deepEqual([null, 'x', '-3', '4'].map(readHouse), [1, 1, 1, 4]);
});
