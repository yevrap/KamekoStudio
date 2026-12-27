// The shared deck (shared/deck.js), as Durak and Tysiacha use it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { faceSvg, backSvg, PIPS } from '../shared/deck.js';
import { buildCardFaceSvg, suitSvgForWatermark } from '../games/durak/cards.js';
import { SUIT_IDS, RANK_MIN, RANK_MAX, displayValue } from '../games/durak/constants.js';

const pips = svg => svg.split('fill="currentColor"').length - 1;

test('a number card shows as many pips as its number, besides the corners', () => {
  for (const suit of Object.keys(PIPS)) {
    for (let n = 6; n <= 10; n++) assert.equal(pips(faceSvg(suit, n, String(n))), n + 4, `${n} of ${suit}`);
  }
});

test('every card in a Durak deck is drawn differently and says its rank', () => {
  const seen = new Set();
  for (const suit of SUIT_IDS) {
    for (let rank = RANK_MIN; rank <= RANK_MAX; rank++) {
      const svg = buildCardFaceSvg(suit, rank);
      assert.ok(svg.includes(`>${displayValue(rank)}</text>`), `${rank} of ${suit}`);
      assert.ok(!/undefined|NaN/.test(svg));
      seen.add(svg);
    }
    assert.ok(suitSvgForWatermark(suit).includes('<path'));
  }
  assert.equal(seen.size, 36);
});

test('the two backs are different, and neither uses ids that would clash on a page', () => {
  assert.notEqual(backSvg('rose'), backSvg('teal'));
  assert.ok(!/ id=/.test(backSvg() + faceSvg('hearts', 'king', 'K')));
});
