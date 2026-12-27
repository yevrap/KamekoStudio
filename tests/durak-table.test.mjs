// The Durak table in VR plays by the arcade game's own rules: shared/3d/durak-game.js.
import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
globalThis.localStorage = {
  getItem: k => saved.has(k) ? saved.get(k) : null,
  setItem: (k, v) => saved.set(k, String(v)),
  removeItem: k => saved.delete(k)
};
const { createDurak, state, ME } = await import('../shared/3d/durak-game.js');

const allCards = () => [...state.deck, ...state.discard, ...state.players.flatMap(p => p.hand),
  ...state.field.attacks, ...state.field.defenses.filter(Boolean)].map(c => c.id);

function playOut(game) {
  game.start();
  for (let i = 0; i < 20000 && !game.isOver(); i++) {
    if (game.update(0.1, false)) continue;
    if (!game.myTurn()) continue;
    const can = state.players[ME].hand.filter(game.canPlay);
    assert.ok(game.status());
    if (game.choice() && Math.random() < 0.3) assert.ok(game.choose());
    else if (can.length) assert.ok(game.play(can[0], ['tap', 'table', 0][i % 3]), 'a playable card was refused');
    const cards = allCards();
    assert.equal(cards.length, 36);
    assert.equal(new Set(cards).size, 36);
  }
}

test('whole games run to an end, every card stays in play, and the result is saved', () => {
  for (const transfers of ['false', 'true']) {
    saved.clear();
    saved.set('durak_perevodnoy', transfers);
    saved.set('durak_first_transfer', transfers);
    const game = createDurak();
    for (let n = 0; n < 40; n++) {
      playOut(game);
      assert.ok(game.isOver(), 'the game got stuck: ' + JSON.stringify(state.field));
    }
    const results = ['durak_wins', 'durak_losses', 'durak_draws'].reduce((sum, k) => sum + Number(saved.get(k) || 0), 0);
    assert.equal(results, 40);
  }
});

const card = (value, suit) => ({ value, suit, id: '' + value + suit });
function defend(mine, attacks) {
  const game = createDurak();
  game.start();
  Object.assign(state, { trumpSuit: 4, attackerSeat: 1, defenderSeat: 0, prioritySeat: 0, attacksThisGame: 2, contributionOrder: [1] });
  state.players[ME].hand = mine;
  state.field.attacks = attacks;
  state.field.defenses = attacks.map(() => null);
  return game;
}

test('a card beats the attack it is put on, and a card put beside them transfers', () => {
  saved.clear();
  let game = defend([card(10, 1), card(14, 1)], [card(7, 1), card(8, 1)]);
  assert.equal(game.choice(), 'take');
  assert.ok(game.play(state.players[ME].hand[0], 1));
  assert.deepEqual(state.field.defenses.map(c => c && c.id), [null, '101']);

  saved.set('durak_perevodnoy', 'true');
  const seven = () => [card(7, 4), card(9, 2), card(10, 2)];
  game = defend(seven(), [card(7, 1)]);
  assert.ok(game.play(state.players[ME].hand[0], 'table'));
  assert.equal(state.defenderSeat, 1, 'put beside it, the seven of trumps should pass the attack on');
  game = defend(seven(), [card(7, 1)]);
  assert.ok(game.play(state.players[ME].hand[0], 0));
  assert.equal(state.field.defenses[0].id, '74', 'put on it, it should beat it');
});

test('a card you may not play is refused, and nothing moves while you hold your last choice', () => {
  saved.clear();
  let game = defend([card(6, 2), card(9, 1)], [card(7, 1)]);
  assert.equal(game.play(state.players[ME].hand[0], 'table'), false);
  assert.equal(state.players[ME].hand.length, 2);
  game = defend([card(6, 2)], [card(7, 1)]);
  assert.equal(game.update(10, true), false, 'took the cards while a card was in the hand');
  game.update(0.1, false);
  assert.equal(game.update(10, false), true);
});
