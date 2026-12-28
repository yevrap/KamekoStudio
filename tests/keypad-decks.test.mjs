import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_DECKS, DEFAULT_DECK_IDS } from '../games/keypad-quest/constants.js';
import { packDeck, unpackDeck } from '../games/keypad-quest/deck-link.js';

const deck = id => BUILTIN_DECKS.find(d => d.id === id);
const answer = (id, k) => deck(id).pairs.find(p => p.k === k)?.v;

test('built-in decks: ids are unique and the defaults exist', () => {
  assert.equal(new Set(BUILTIN_DECKS.map(d => d.id)).size, BUILTIN_DECKS.length);
  for (const id of DEFAULT_DECK_IDS) assert.ok(deck(id), id);
});

test('built-in decks: every question is asked once and its answer can be typed on the keypad', () => {
  const seen = new Set();
  for (const d of BUILTIN_DECKS) for (const { k, v } of d.pairs) {
    assert.ok(!seen.has(k), `${k} is asked twice`);
    seen.add(k);
    assert.match(v, /^[a-z0-9][a-z0-9 ]*$/i, `${k}: ${v}`);
  }
});

test('math decks: every answer is right', () => {
  const ops = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b };
  for (const id of ['b-easy-math', 'b-math']) for (const { k, v } of deck(id).pairs) {
    const [a, op, b] = k.split(' ');
    assert.equal(Number(v), ops[op](Number(a), Number(b)), k);
  }
});

test('US state decks: all 50, abbreviations asked both ways', () => {
  assert.equal(deck('b-state-codes').pairs.length, 100);
  assert.equal(deck('b-state-capitals').pairs.length, 50);
  const codes = deck('b-state-codes').pairs.map(p => p.v).filter(v => /^[A-Z]{2}$/.test(v));
  assert.equal(new Set(codes).size, 50);
  assert.equal(answer('b-state-codes', 'California in two letters'), 'CA');
  assert.equal(answer('b-state-codes', 'Which state is NH?'), 'New Hampshire');
  assert.equal(answer('b-state-capitals', 'Capital of Minnesota'), 'Saint Paul');
});

test('a deck in any alphabet survives being shared as a link, and old links still open', () => {
  const shared = { name: 'Столицы ü', pairs: [{ k: 'Франция?', v: 'paris' }] };
  assert.deepEqual(unpackDeck(new URLSearchParams('import=' + packDeck(shared)).get('import')), shared);
  const old = { name: 'Café >>>???', pairs: [{ k: 'a?>', v: 'b' }] };
  assert.deepEqual(unpackDeck(new URLSearchParams('import=' + btoa(JSON.stringify(old))).get('import')), old);
});
