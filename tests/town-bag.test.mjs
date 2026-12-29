import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOTS, thingsFor, canBeEmpty, colorOf, equip, takeOff, toggle } from '../shared/3d/bag.js';
import { LOOK_GROUPS, DEFAULT_LOOK, clean } from '../shared/3d/look.js';
import { makeThing } from '../shared/3d/people.js';

globalThis.localStorage = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };

test('every choice in the bag belongs to one place on your body', () => {
  const inBag = LOOK_GROUPS.find(g => g.id === 'bag').fields.map(f => f.key);
  assert.deepEqual(SLOTS.flatMap(s => [s.key, ...s.colors.map(c => c.key)]).filter(Boolean).sort(), inBag.sort());
});

test('everything in the bag has a picture', () => {
  for (const slot of SLOTS) for (const { value } of slot.key ? thingsFor(slot) : [{ value: '' }]) {
    const thing = makeThing(slot.key ? { ...DEFAULT_LOOK, [slot.key]: value } : DEFAULT_LOOK, slot.key || 'legs');
    assert.ok(thing.children.length && thing.children.every(c => c.geometry.attributes.position.count > 10), `${slot.id} ${value}`);
  }
});

test('putting on and taking off gives a look that can be saved, and leaves the rest alone', () => {
  const cap = equip(DEFAULT_LOOK, 'hat', 'cap');
  assert.deepEqual(cap, { ...DEFAULT_LOOK, hat: 'cap' });
  assert.deepEqual(clean(LOOK_GROUPS, DEFAULT_LOOK, cap), cap);
  assert.equal(takeOff(cap, 'hat').hat, 'none');
  assert.equal(takeOff(cap, 'top').top, 'coat', 'there is always a top');
  assert.equal(canBeEmpty(SLOTS.find(s => s.key === 'top')), false);
});

test('a thing keeps its color while another is on', () => {
  let look = { ...equip(DEFAULT_LOOK, 'neck', 'scarf'), neckColor: '#123456' };
  look = { ...equip(look, 'neck', 'bow'), neckColor: '#abcdef' };
  assert.equal(colorOf(look, 'neck', 'scarf'), '#123456');
  assert.equal(equip(look, 'neck', 'scarf').neckColor, '#123456');
});

test('toggle puts back what was there before, unless it is no longer yours', () => {
  const guitar = equip(DEFAULT_LOOK, 'back', 'guitar');
  const wings = toggle(guitar, 'back', 'wings');
  assert.equal(wings.back, 'wings');
  assert.equal(toggle(wings, 'back', 'wings').back, 'guitar');
  const over = toggle(equip(DEFAULT_LOOK, 'back', 'balloons'), 'back', 'wings');
  assert.equal(toggle(over, 'back', 'wings').back, 'none');
});

test('what costs tickets is only yours once you have it', () => {
  const head = SLOTS.find(s => s.key === 'hat'), top = () => thingsFor(head).find(t => t.value === 'tophat').mine;
  assert.equal(top(), false);
  localStorage.setItem('prize_saves', JSON.stringify({ paid: { 'hat-tophat': 40 } }));
  assert.equal(top(), true);
});
