import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, OUTFITS } from '../shared/3d/look.js';
import { DEFAULT_STYLE, THEMES, PARTS, fromTheme } from '../shared/3d/style.js';
import { ownClothes, keepClothes, ownPart, keepParts, SAVED } from '../shared/3d/own.js';

const box = () => { globalThis.localStorage = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } }; };

test('trying outfits never costs you the clothes you chose yourself', () => {
  box();
  keepClothes(DEFAULT_LOOK);
  assert.equal(ownClothes(), null, 'what you start with is not yours yet');
  const mine = { ...DEFAULT_LOOK, hat: 'crown', topColor: '#123456', hair: 'bun' };
  keepClothes(mine);
  for (const { wear } of OUTFITS) keepClothes({ ...mine, ...wear });
  assert.equal(ownClothes().hat, 'crown');
  assert.equal(ownClothes().topColor, '#123456');
  assert.ok(!('hair' in ownClothes()), 'your hair is not clothes');
});

test('what you gave back does not come back with your clothes', () => {
  box();
  localStorage.setItem('prize_saves', '{"paid":{"hat-tophat":40}}');
  keepClothes({ ...DEFAULT_LOOK, hat: 'tophat', neck: 'scarf' });
  assert.equal(ownClothes().hat, 'tophat');
  localStorage.setItem('prize_saves', '{"paid":{}}');
  assert.deepEqual([ownClothes().hat, ownClothes().neck], ['none', 'scarf']);
});

test('colors you once chose for a part of the town stay yours', () => {
  box();
  keepParts({ ...DEFAULT_STYLE, ...THEMES.snow });
  assert.equal(localStorage.getItem(SAVED), null);
  const mine = { ...DEFAULT_STYLE, roofA: '#123456', carpetPattern: 'plain' };
  keepParts(mine);
  keepParts({ ...mine, ...fromTheme('candy', PARTS[0]) });
  assert.equal(ownPart('houses').roofA, '#123456');
  assert.equal(ownPart('inside').carpetPattern, 'plain');
  assert.equal(ownPart('outdoors'), null);
});

test('a broken save is no trouble', () => {
  for (const bad of ['{', '7', '[]', '{"clothes":3,"parts":[]}', '{"parts":{"houses":{"roofA":"red"}}}']) {
    box();
    localStorage.setItem(SAVED, bad);
    assert.equal(ownClothes(), null);
    if (ownPart('houses')) assert.equal(ownPart('houses').roofA, DEFAULT_STYLE.roofA);
  }
});
