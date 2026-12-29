import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_GROUPS, DEFAULT_LOOK, OUTFITS, wears, clean, cleanLook, shuffled, hasOn, putOn, putOff } from '../shared/3d/look.js';
import { dress, makePerson } from '../shared/3d/people.js';

const fields = LOOK_GROUPS.flatMap(g => g.fields);

test('every choice has a default that is on offer', () => {
  assert.deepEqual([...fields.map(f => f.key), 'wings', 'wingsColor'].sort(), Object.keys(DEFAULT_LOOK).sort());
  assert.deepEqual(clean(LOOK_GROUPS, DEFAULT_LOOK, DEFAULT_LOOK), DEFAULT_LOOK);
  for (const f of fields) assert.ok(f.options ? f.options.some(o => o[0] === DEFAULT_LOOK[f.key]) : f.colors.includes(DEFAULT_LOOK[f.key]), f.key);
});

test('a broken or old save keeps what is valid and never stops the town', () => {
  for (const bad of [null, 7, 'x', []]) assert.deepEqual(clean(LOOK_GROUPS, DEFAULT_LOOK, bad), DEFAULT_LOOK);
  const saved = clean(LOOK_GROUPS, DEFAULT_LOOK, { hair: 'bun', hat: 'gone', skin: 'red;', topColor: '#123abc', extra: 1 });
  assert.deepEqual(saved, { ...DEFAULT_LOOK, hair: 'bun', topColor: '#123abc' });
});

test('every single choice, and many mixed ones, can be drawn', () => {
  const person = makePerson();
  const check = look => {
    dress(person, look);
    let points = 0;
    person.traverse(o => {
      if (!o.geometry) return;
      const { array } = o.geometry.attributes.position;
      points += array.length;
      assert.ok(array.every(Number.isFinite), JSON.stringify(look));
    });
    assert.ok(points > 1000);
  };
  for (const f of fields) for (const [value] of f.options || []) check({ ...DEFAULT_LOOK, [f.key]: value });
  for (let i = 0; i < 60; i++) check(clean(LOOK_GROUPS, DEFAULT_LOOK, shuffled(LOOK_GROUPS)));
});

test('every outfit in the Wardrobe can also be put together by hand, and knows when you wear it', () => {
  for (const { name, wear } of OUTFITS) {
    const look = { ...DEFAULT_LOOK, hair: 'curls', ...wear };
    assert.deepEqual(clean(LOOK_GROUPS, DEFAULT_LOOK, look), look, name);
    assert.equal(wears(look, wear), true, name);
    assert.equal(wears(DEFAULT_LOOK, wear), false, name);
    assert.equal(look.hair, 'curls');
  }
});

test('the golden wings are on or off by themselves, also in a save from when they were on your back', () => {
  const old = cleanLook({ hat: 'cap', back: 'skywings', backColor: '#123456' });
  assert.deepEqual([old.wings, old.wingsColor, old.back, old.hat], ['on', '#123456', 'none', 'cap']);
  assert.deepEqual(cleanLook(old), old);
  const golden = { field: 'back', value: 'skywings' }, guitar = { ...DEFAULT_LOOK, back: 'guitar' };
  const both = putOn(guitar, golden);
  assert.ok(hasOn(both, golden) && both.back === 'guitar', 'the guitar stays under them');
  assert.deepEqual(putOff(both, golden), guitar);
  assert.ok(!fields.find(f => f.key === 'back').options.some(o => o[0] === 'skywings'), 'they are not a thing to wear');
  assert.ok(makePerson(both).userData.wings && !makePerson(guitar).userData.wings);
});
