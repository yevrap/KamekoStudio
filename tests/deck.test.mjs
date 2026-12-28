// The shared deck (shared/deck.js), as Durak and Tysiacha use it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { faceSvg, backSvg, PIPS } from '../shared/deck.js';
import { handLayout, MIN_STEP } from '../shared/hand-fit.js';
import { buildCardFaceSvg, suitSvgForWatermark } from '../games/durak/cards.js';
import { SUIT_IDS, RANK_MIN, RANK_MAX, displayValue } from '../games/durak/constants.js';

test('the rank and suit fit the strip a fanned hand shows (shared/hand-fit.js)', () => {
  for (const suit of Object.keys(PIPS)) {
    for (const [rank, label] of [[6, '6'], [10, '10'], ['queen', 'Q'], ['ace', 'A']]) {
      const [, x, scale] = faceSvg(suit, rank, label).match(/translate\(([\d.]+) 52\) scale\(([\d.]+)\)/).map(Number);
      const strip = MIN_STEP * 100;
      assert.ok(x + 21 * scale <= strip, `${label} of ${suit}: the suit runs under the next card`);
      assert.ok(scale >= 0.7, 'the corner suit is large');
    }
    const [, left, width] = faceSvg(suit, 10, '10').match(/<text x="([\d.]+)".*?textLength="([\d.]+)"/).map(Number);
    assert.ok(left + width <= MIN_STEP * 100, 'the 10 runs under the next card');
  }
});

test('a phone hand always fits, with every card readable, in two rows at most', () => {
  for (const avail of [303, 335, 372, 387, 414]) {
    for (let n = 1; n <= 35; n++) {
      const max = Math.min(108, (avail + 17) * 0.26);
      const { cardW, step, perRow, rows } = handLayout(n, avail, max);
      const at = `${n} cards in ${avail}px: ${JSON.stringify({ cardW, step, perRow, rows })}`;
      assert.ok(rows <= 2 && rows * perRow >= n, at);
      assert.ok(cardW + (perRow - 1) * step <= avail, at);
      assert.ok(perRow === 1 || step >= cardW * MIN_STEP - 0.1, at);
      if (n <= 6) assert.ok(rows === 1 && cardW >= max * 0.85, at);
    }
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
