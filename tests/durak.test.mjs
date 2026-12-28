import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Card, canBeat, buildDeck, cardStrength } from '../games/durak/constants.js';
import {
  state, newGame, setupPlayers, getPlayer, isTrump,
  nextActiveSeat, adjacentContributors, activeCount
} from '../games/durak/state.js';
import {
  legalAttack, legalDefense, playAttack, playDefense,
  passAttack, declareTake, pileOnPass, endBout, dealInitial, checkGameOver,
  legalTransfer, playTransfer, defenseTargetIndex, defenseTargets, forcedAction, playForcedAction,
  shutOutOfThrowIn
} from '../games/durak/gameplay.js';
import { _test_aiTurn, speedMultiplier, aiThinkMs, AI_FORCED_MS } from '../games/durak/ai.js';
import { fieldLayout, pairHeight } from '../games/durak/layout.js';
import { eventText, leadText } from '../games/durak/log.js';

global.localStorage = {
  _store: {},
  getItem: function(k) { return this._store[k] || null; },
  setItem: function(k, v) { this._store[k] = String(v); }
};

// ─── canBeat (pure rule) ─────────────────────────────────────────────────────

test('canBeat: higher same suit beats lower same suit', () => {
  assert.equal(canBeat(new Card(7, 1), new Card(9, 1), 4), true);
});

test('canBeat: lower same suit cannot beat higher same suit', () => {
  assert.equal(canBeat(new Card(10, 1), new Card(8, 1), 4), false);
});

test('canBeat: equal value same suit cannot beat', () => {
  assert.equal(canBeat(new Card(10, 1), new Card(10, 1), 4), false);
});

test('canBeat: trump beats any non-trump', () => {
  assert.equal(canBeat(new Card(14, 1), new Card(6, 4), 4), true);
});

test('canBeat: non-trump cannot beat trump', () => {
  assert.equal(canBeat(new Card(6, 4), new Card(14, 1), 4), false);
});

test('canBeat: higher trump beats lower trump', () => {
  assert.equal(canBeat(new Card(7, 4), new Card(8, 4), 4), true);
});

test('canBeat: lower trump cannot beat higher trump', () => {
  assert.equal(canBeat(new Card(10, 4), new Card(8, 4), 4), false);
});

test('canBeat: different non-trump suits cannot beat', () => {
  assert.equal(canBeat(new Card(6, 1), new Card(14, 2), 4), false);
});

// ─── buildDeck ───────────────────────────────────────────────────────────────

test('buildDeck: 36 unique cards (4 suits × 9 ranks 6-14)', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 36);
  assert.equal(new Set(deck.map(c => c.id)).size, 36);
});

test('buildDeck: covers all suits and ranks 6–14', () => {
  const deck = buildDeck();
  for (let s = 1; s <= 4; s++) {
    for (let v = 6; v <= 14; v++) {
      assert.ok(deck.find(c => c.value === v && c.suit === s), `missing ${v}/${s}`);
    }
  }
});

// ─── cardStrength ────────────────────────────────────────────────────────────

test('cardStrength: trump always ranks above any non-trump', () => {
  assert.ok(cardStrength(new Card(6, 4), 4) > cardStrength(new Card(14, 1), 4));
});

test('cardStrength: within same group, higher value wins', () => {
  assert.ok(cardStrength(new Card(10, 1), 4) > cardStrength(new Card(7, 1), 4));
});

// ─── newGame / dealInitial ──────────────────────────────────────────────────

test('newGame(ai,2): trump set from bottom; deck is 36 pre-deal', () => {
  newGame('ai', 2);
  assert.equal(state.trumpSuit, parseInt(state.trumpCard.suit));
  assert.equal(state.deck.length, 36);
  assert.equal(state.players.length, 2);
  assert.equal(state.players[0].isHuman, true);
  assert.equal(state.players[1].isHuman, false);
});

test('newGame + dealInitial: everyone holds 6 cards (2 players)', () => {
  newGame('ai', 2);
  dealInitial();
  assert.equal(state.players[0].hand.length, 6);
  assert.equal(state.players[1].hand.length, 6);
  assert.equal(state.deck.length, 24);
});

test('newGame + dealInitial: 4-player deal draws 24 total', () => {
  newGame('ai', 4);
  dealInitial();
  assert.equal(state.players.length, 4);
  for (let i = 0; i < 4; i++) assert.equal(state.players[i].hand.length, 6);
  assert.equal(state.deck.length, 36 - 24);
});

test('hotseat mode marks all players human', () => {
  newGame('hotseat', 3);
  for (let i = 0; i < 3; i++) assert.equal(state.players[i].isHuman, true);
});

// ─── Opening lead: the lowest trump attacks first (p1-57) ──────────────────

// Stack the deck so dealInitial() hands each seat exactly hands[seat] (six
// [value, suit] pairs). `under` stays in the deck; its first card is the
// face-up trump. With no `under` (6 players) the trump is hands[5][5].
function stackDeal(mode, count, hands, under = []) {
  newGame(mode, count);
  const C = ([v, s]) => new Card(v, s);
  const deck = under.map(C);
  for (let s = count - 1; s >= 0; s--) deck.push(...hands[s].map(C).reverse());
  state.deck = deck;
  state.trumpCard = deck[0];
  state.trumpSuit = deck[0].suit;
  dealInitial();
}

// Six non-trump cards (hearts are trump in these deals).
const plain = s => [8, 9, 10, 11, 12, 13].map(v => [v, (s % 3) + 1]);
const plainHands = count => Array.from({ length: count }, (_, s) => plain(s));

test('opening lead: whichever seat holds the lowest trump attacks, the next seat defends', () => {
  for (let k = 0; k < 4; k++) {
    const hands = plainHands(4);
    hands[k][0] = [7, 4];
    hands[(k + 2) % 4][0] = [9, 4];
    hands[(k + 3) % 4][1] = [14, 4];
    stackDeal('ai', 4, hands, [[13, 4]]);
    assert.equal(state.attackerSeat, k, 'lowest trump 7♥ is at seat ' + k);
    assert.equal(state.prioritySeat, k);
    assert.equal(state.defenderSeat, (k + 1) % 4);
    assert.deepEqual(state.openingLead, { seat: k, card: state.players[k].hand[0] });
  }
});

test('opening lead: the face-up trump under the deck is nobody\'s, so it doesn\'t count', () => {
  const hands = plainHands(2);
  hands[0][0] = [10, 4];
  hands[1][0] = [8, 4];
  stackDeal('ai', 2, hands, [[6, 4], [7, 1]]);
  assert.equal(state.trumpCard.id, '64');
  assert.equal(state.deck[0].id, '64', 'the 6♥ is still under the deck');
  assert.equal(state.attackerSeat, 1);
  assert.equal(state.openingLead.card.id, '84');
});

test('opening lead: at 6 players the face-up trump is dealt, so it counts', () => {
  const hands = plainHands(6);
  hands[2][0] = [7, 4];
  hands[5][5] = [6, 4];   // the 36th card: the face-up trump
  stackDeal('ai', 6, hands);
  assert.equal(state.deck.length, 0);
  assert.equal(state.trumpCard.id, '64');
  assert.equal(state.attackerSeat, 5);
  assert.equal(state.defenderSeat, 0, 'the defender wraps round to seat 0');
  assert.equal(state.openingLead.card.id, '64');
});

test('opening lead: nobody holding a trump falls back to seat 0', () => {
  stackDeal('ai', 2, plainHands(2), [[6, 4]]);
  assert.equal(state.attackerSeat, 0);
  assert.equal(state.defenderSeat, 1);
  assert.equal(state.prioritySeat, 0);
  assert.deepEqual(state.openingLead, { seat: 0, card: null });
});

test('opening lead: the log and the status line say who leads and why', () => {
  const hands = plainHands(3);
  hands[2][3] = [7, 4];
  stackDeal('ai', 3, hands, [[13, 4]]);
  const lead = state.log.filter(e => e.type === 'lead');
  assert.equal(lead.length, 1);
  assert.equal(eventText(lead[0]), 'CPU 2 has the lowest trump, 7❤, and attacks first');
  assert.equal(leadText(2, state.openingLead.card, true), 'You have the lowest trump, 7❤, and attack first');

  stackDeal('ai', 2, plainHands(2), [[6, 4]]);
  assert.equal(eventText(state.log[0]), 'Nobody holds a trump — you attack first');
  stackDeal('hotseat', 2, plainHands(2), [[6, 4]]);
  assert.equal(eventText(state.log[0]), 'Nobody holds a trump — Player 1 attacks first');
});

test('opening lead: on random deals at 2–6 players the attacker always holds the lowest dealt trump', () => {
  for (let count = 2; count <= 6; count++) {
    for (let i = 0; i < 200; i++) {
      newGame('ai', count);
      dealInitial();
      let low = null;
      for (const p of state.players) {
        for (const c of p.hand) if (c.suit === state.trumpSuit && (!low || c.value < low.value)) low = c;
      }
      const leader = state.players[state.attackerSeat];
      if (low) assert.ok(leader.hand.includes(low), count + 'p: leader does not hold ' + low.id);
      else assert.equal(state.attackerSeat, 0);
      assert.equal(state.defenderSeat, (state.attackerSeat + 1) % count);
    }
  }
});

test('opening lead: a first-turn transfer still means the match\'s first attack, whoever makes it', () => {
  const hands = plainHands(3);
  hands[2][0] = [7, 4];
  hands[2][1] = [6, 1];
  hands[0][0] = [6, 2];
  stackDeal('ai', 3, hands, [[13, 4]]);
  state.variantPerevodnoy = true;
  state.variantFirstTransfer = false;
  assert.equal(playAttack(2, '61'), true);   // CPU 2 leads; you defend
  assert.equal(state.attacksThisGame, 1);
  assert.equal(legalTransfer(0, state.players[0].hand[0]), false);
  state.variantFirstTransfer = true;
  assert.equal(legalTransfer(0, state.players[0].hand[0]), true);
});

// ─── Rotation helpers ───────────────────────────────────────────────────────

test('nextActiveSeat skips eliminated seats', () => {
  setupPlayers('ai', 4);
  state.players[1].isOut = true;
  assert.equal(nextActiveSeat(0), 2);
  assert.equal(nextActiveSeat(2), 3);
  assert.equal(nextActiveSeat(3), 0);
});

// ─── adjacentContributors ───────────────────────────────────────────────────

test('adjacentContributors at 2 players = [attacker] only', () => {
  newGame('ai', 2);
  state.attackerSeat = 0; state.defenderSeat = 1;
  assert.deepEqual(adjacentContributors(), [0]);
});

test('adjacentContributors at 3 players = [attacker, rightOfDefender]', () => {
  newGame('ai', 3);
  state.attackerSeat = 0; state.defenderSeat = 1;
  assert.deepEqual(adjacentContributors(), [0, 2]);
});

test('adjacentContributors at 4 players excludes the far seat', () => {
  newGame('ai', 4);
  state.attackerSeat = 0; state.defenderSeat = 1;
  // primary = 0, right of defender (1) = 2. Seat 3 must NOT be a contributor.
  assert.deepEqual(adjacentContributors(), [0, 2]);
});

test('adjacentContributors at 6 players excludes far seats', () => {
  newGame('ai', 6);
  state.attackerSeat = 0; state.defenderSeat = 1;
  assert.deepEqual(adjacentContributors(), [0, 2]);
});

// ─── legalAttack ────────────────────────────────────────────────────────────

function seatContributor(count, attacker, defender) {
  newGame('ai', count);
  state.attackerSeat = attacker;
  state.defenderSeat = defender;
  state.prioritySeat = attacker;
  state.phase = 'playing';
  state.field.attacks = [];
  state.field.defenses = [];
  state.contributionOrder = [];
  for (const p of state.players) p.hand = [];
}

test('legalAttack: opening attacker can play any card', () => {
  seatContributor(4, 0, 1);
  const c = new Card(7, 1);
  state.players[0].hand = [c];
  state.players[1].hand = [new Card(8, 1), new Card(8, 2), new Card(8, 3), new Card(8, 4), new Card(9, 1), new Card(9, 2)];
  assert.equal(legalAttack(0, c), true);
});

test('legalAttack: non-adjacent seat cannot throw in', () => {
  seatContributor(4, 0, 1);
  // Bout in progress, a 7 is on the field.
  state.field.attacks = [new Card(7, 1)];
  state.field.defenses = [null];
  state.prioritySeat = 3;
  const c = new Card(7, 2);
  state.players[3].hand = [c];
  state.players[1].hand = [new Card(10, 1), new Card(10, 2), new Card(10, 3)];
  assert.equal(legalAttack(3, c), false);
});

test('legalAttack: 6-card cap enforced', () => {
  seatContributor(3, 0, 1);
  // Field already has 6 attacks all defended.
  state.field.attacks = [
    new Card(7, 1), new Card(7, 2), new Card(7, 3), new Card(7, 4),
    new Card(8, 1), new Card(8, 2)
  ];
  state.field.defenses = [
    new Card(9, 1), new Card(9, 2), new Card(9, 3), new Card(9, 4),
    new Card(10, 1), new Card(10, 2)
  ];
  const c = new Card(7, 1);
  state.players[0].hand = [new Card(8, 3)];
  assert.equal(legalAttack(0, new Card(8, 3)), false);
});

test('legalAttack: capped by defender hand size', () => {
  seatContributor(3, 0, 1);
  // Defender has 1 card, 0 defenses so far, 1 undefended attack already.
  state.field.attacks = [new Card(7, 1)];
  state.field.defenses = [null];
  state.prioritySeat = 0;  // Can't happen normally (priority should be defender) — force it
  const c = new Card(7, 2);
  state.players[0].hand = [c];
  state.players[1].hand = [new Card(14, 4)];
  // Undefended (1) >= defender.hand.length (1) → blocked
  assert.equal(legalAttack(0, c), false);
});

// ─── Full bout: attack → defend → pass → rotation ──────────────────────────

test('bout: defended round → defender becomes next attacker (3 players)', () => {
  newGame('ai', 3);
  state.deck = []; // skip draws for determinism
  state.trumpSuit = 4;
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  // Give each player an extra card so none are eliminated on this bout.
  state.players[0].hand = [new Card(7, 1), new Card(12, 3)];
  state.players[1].hand = [new Card(9, 1), new Card(12, 2)];
  state.players[2].hand = [new Card(14, 2), new Card(12, 1)];

  const c1 = state.players[0].hand[0];
  assert.equal(playAttack(0, c1.id), true);
  assert.equal(state.prioritySeat, 1);

  const c2 = state.players[1].hand[0];
  assert.equal(playDefense(1, c2.id), true);
  assert.equal(state.prioritySeat, 0);

  // Attacker passes, then contributor passes → defended
  assert.equal(passAttack(0), true);
  assert.equal(state.prioritySeat, 2);
  assert.equal(passAttack(2), true);

  assert.equal(state.attackerSeat, 1); // defender became attacker
  assert.equal(state.defenderSeat, 2);
  assert.equal(state.phase, 'playing');
  assert.equal(state.discard.length, 2);
});

test('bout: taken round → defender skipped, next seat attacks', () => {
  newGame('ai', 3);
  state.deck = [];
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  state.players[0].hand = [new Card(7, 1), new Card(12, 3)];
  state.players[1].hand = [new Card(6, 2), new Card(12, 2)]; // can't beat
  state.players[2].hand = [new Card(13, 4)]; // no rank match, can't throw on

  playAttack(0, state.players[0].hand[0].id);
  assert.equal(state.prioritySeat, 1);
  assert.equal(declareTake(1), true);

  // Defender (seat 1) is skipped → next attacker is nextActiveSeat(1) = 2
  assert.equal(state.attackerSeat, 2);
  assert.equal(state.defenderSeat, 0);
  // Defender absorbed the card (kept their 2 + took 1 = 3)
  assert.equal(state.players[1].hand.length, 3);
});

// ─── Pile-on on the taker ──────────────────────────────────────────────────

test('pileOn: non-adjacent seat cannot throw; cards end up with defender', () => {
  newGame('ai', 4);
  state.deck = [];
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  state.players[0].hand = [new Card(7, 1), new Card(7, 2)];
  state.players[1].hand = [new Card(6, 3), new Card(8, 3), new Card(9, 3)]; // can't beat; room for 2 pile-ons
  state.players[2].hand = [new Card(7, 3)]; // right-of-defender: legal
  state.players[3].hand = [new Card(7, 4)]; // far seat: NOT legal

  playAttack(0, state.players[0].hand[0].id); // 7♠
  declareTake(1);
  assert.equal(state.phase, 'pileOn');
  assert.equal(state.prioritySeat, 0);

  // Seat 3 is not a contributor.
  assert.equal(legalAttack(3, state.players[3].hand[0]), false);

  // Seat 0 throws on 7♣
  assert.equal(playAttack(0, state.players[0].hand.find(c => c.value === 7 && c.suit === 2).id), true);
  // Then seat 2 (right-of-defender) throws on 7♦
  assert.equal(state.prioritySeat, 2);
  assert.equal(playAttack(2, state.players[2].hand[0].id), true);
  // Seat 0 passes, seat 2 already played; next is seat 0.
  // cyclePilePriority after seat 2's throw puts priority back on seat 0.
  assert.equal(state.prioritySeat, 0);
  pileOnPass(0);
  assert.equal(state.prioritySeat, 2);
  pileOnPass(2);

  // Bout ended with all cards to defender (seat 1).
  // Original 7♠ + 7♣ from seat 0 + 7♦ from seat 2 = 3 cards.
  assert.equal(state.players[1].hand.length, 3 /*kept*/ + 3);
});

// ─── Shut out of the throw-in (p1-56) ───────────────────────────────────────

test('shutOutOfThrowIn: nobody at 2–3 players — every other seat sits next to the defender', () => {
  newGame('ai', 3);
  state.attackerSeat = 0; state.defenderSeat = 1;
  assert.equal(shutOutOfThrowIn(0), null);
  assert.equal(shutOutOfThrowIn(2), null);
  assert.equal(shutOutOfThrowIn(1), null); // the defender is never "shut out"
});

test('shutOutOfThrowIn: at 4 players the seat across from the defender gets the two neighbours', () => {
  newGame('ai', 4);
  state.attackerSeat = 1; state.defenderSeat = 2;
  assert.deepEqual(shutOutOfThrowIn(0), [1, 3]);
  assert.equal(shutOutOfThrowIn(1), null);
  assert.equal(shutOutOfThrowIn(3), null);
});

test('shutOutOfThrowIn: at 6 players all three far seats are shut out; an eliminated seat is not', () => {
  newGame('ai', 6);
  state.attackerSeat = 0; state.defenderSeat = 1;
  assert.deepEqual(shutOutOfThrowIn(3), [0, 2]);
  assert.deepEqual(shutOutOfThrowIn(4), [0, 2]);
  assert.deepEqual(shutOutOfThrowIn(5), [0, 2]);
  state.players[4].isOut = true;
  assert.equal(shutOutOfThrowIn(4), null);
});

test('shutOutOfThrowIn: Yev\'s bout — a transfer away from the attacker shuts them out of the pile-on', () => {
  // 4 players, trump ♦. Seat 0 attacks seat 1 with 10♣; seat 1 transfers
  // with 10♠ to seat 2, who covers both, then takes seat 1's J♥. Seat 0
  // holds 10♦ and J♦ but sits across from seat 2: neighbours-only (Q1=A).
  newGame('ai', 4);
  state.deck = []; state.trumpSuit = 3;
  state.variantPerevodnoy = true; state.variantFirstTransfer = false;
  state.attacksThisGame = 5;
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = []; state.contributionOrder = [];
  state.players[0].hand = [new Card(10, 2), new Card(10, 3), new Card(11, 3)];
  state.players[1].hand = [new Card(10, 1), new Card(11, 4), new Card(7, 1)];
  state.players[2].hand = [new Card(11, 2), new Card(12, 3), new Card(7, 2), new Card(8, 2), new Card(9, 2)];
  state.players[3].hand = [new Card(12, 1), new Card(7, 4)];
  const card = (s, v, su) => state.players[s].hand.find(c => c.value === v && c.suit === su);

  assert.equal(shutOutOfThrowIn(0), null); // attacking seat 1, a neighbour
  playAttack(0, card(0, 10, 2).id);
  assert.equal(playTransfer(1, card(1, 10, 1).id), true);
  assert.deepEqual(shutOutOfThrowIn(0), [1, 3]);
  playDefense(2, card(2, 11, 2).id);
  playDefense(2, card(2, 12, 3).id);
  assert.equal(playAttack(1, card(1, 11, 4).id), true);
  assert.equal(declareTake(2), true);
  assert.equal(state.phase, 'pileOn');
  assert.deepEqual(shutOutOfThrowIn(0), [1, 3]);
  state.prioritySeat = 0;
  assert.equal(legalAttack(0, card(0, 10, 3)), false, 'the rule itself is unchanged');
});

// ─── Pile-on cap (p1-53) ────────────────────────────────────────────────────

test('pileOn cap: a take by a 1-card defender closes the bout at once', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(7, 2), new Card(7, 3)];
  state.players[1].hand = [new Card(6, 2)];
  playAttack(0, state.players[0].hand[0].id);
  declareTake(1);
  // One unbeaten card already matches the one card held: nothing can be piled on.
  assert.equal(state.phase, 'playing');
  assert.equal(state.players[1].hand.length, 2);
});

test('pileOn cap: unbeaten cards never outnumber the defender\'s hand', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(7, 2), new Card(7, 3), new Card(7, 4)];
  state.players[1].hand = [new Card(6, 2), new Card(8, 3), new Card(9, 3)];
  playAttack(0, state.players[0].hand[0].id);
  declareTake(1);
  assert.equal(state.phase, 'pileOn');
  assert.equal(playAttack(0, state.players[0].hand[0].id), true);  // 2 unbeaten vs 3 held
  assert.equal(playAttack(0, state.players[0].hand[0].id), true);  // 3 vs 3
  assert.equal(legalAttack(0, state.players[0].hand[0]), false);   // a 4th would outnumber
  assert.equal(forcedAction(0), 'done');
});

// ─── Forced moves: a turn with no playable card (p1-53) ─────────────────────

test('forcedAction: defender out of cards → Pass is forced, not a dead throw-in (reported bug)', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(7, 2), new Card(9, 3)];
  state.players[1].hand = [new Card(10, 1)];
  playAttack(0, state.players[0].hand[0].id);
  playDefense(1, state.players[1].hand[0].id); // beaten with the defender's last card
  assert.equal(state.prioritySeat, 0);
  // 7♣ matches the field, but a defender with no cards can't be thrown at.
  assert.equal(legalAttack(0, state.players[0].hand[0]), false);
  assert.equal(forcedAction(0), 'pass');
  assert.equal(playForcedAction(0), true);
  assert.equal(state.field.attacks.length, 0);
  assert.equal(state.discard.length, 2); // bout closed as defended
});

test('forcedAction: null while a card is playable or it is not your turn', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(7, 2)];
  state.players[1].hand = [new Card(10, 1), new Card(6, 3)];
  assert.equal(forcedAction(0), null);  // opening attack
  playAttack(0, state.players[0].hand[0].id);
  assert.equal(forcedAction(0), null);  // defender's turn
  assert.equal(forcedAction(1), null);  // 10♠ beats 7♠
  playDefense(1, state.players[1].hand[0].id);
  assert.equal(forcedAction(0), null);  // 7♣ can still go in: the defender holds a card
  assert.equal(playForcedAction(0), false);
});

test('forcedAction: pile-on with nothing left to throw → Done is forced', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(7, 2), new Card(12, 3)];
  state.players[1].hand = [new Card(6, 2), new Card(8, 3), new Card(9, 3)];
  playAttack(0, state.players[0].hand[0].id);
  declareTake(1);
  assert.equal(forcedAction(0), null);  // 7♣ can pile on
  playAttack(0, state.players[0].hand.find(c => c.value === 7).id);
  assert.equal(state.prioritySeat, 0);
  assert.equal(forcedAction(0), 'done');
  assert.equal(playForcedAction(0), true);
  assert.equal(state.players[1].hand.length, 3 + 2);
});

test('forcedAction: a thrower holding 0 cards passes; the next thrower still gets a turn', () => {
  newGame('ai', 3); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1)];
  state.players[1].hand = [new Card(10, 1), new Card(6, 2)];
  state.players[2].hand = [new Card(11, 2)];
  playAttack(0, state.players[0].hand[0].id);
  playDefense(1, state.players[1].hand[0].id);
  assert.equal(forcedAction(0), 'pass');
  playForcedAction(0);
  assert.equal(state.prioritySeat, 2);
  assert.equal(forcedAction(2), 'pass'); // J♣ matches nothing on the field
});

test('forcedAction: defender with no beat and no transfer → Take is forced', () => {
  newGame('ai', 2); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(12, 1), new Card(9, 3)];
  state.players[1].hand = [new Card(7, 1), new Card(8, 2)];
  playAttack(0, state.players[0].hand[0].id); // Q♠
  assert.equal(forcedAction(1), 'take');
  assert.equal(playForcedAction(1), true);
  assert.equal(state.players[1].hand.length, 3); // nothing to pile on: took Q♠ alone
});

test('forcedAction: a legal transfer keeps Take optional; one the next seat can\'t cover does not', () => {
  setupTransferBoard();                  // seat 1 holds 6♣ against 6♠, nothing that beats it
  assert.equal(forcedAction(1), null);
  state.players[2].hand = [new Card(7, 1)]; // too few cards to defend a grown attack
  assert.equal(legalTransfer(1, state.players[1].hand[0]), false);
  assert.equal(forcedAction(1), 'take');
});

// ─── Game log ───────────────────────────────────────────────────────────────

test('log: every pass is recorded — attacker, thrower, and pile-on Done (passes were never logged)', () => {
  newGame('ai', 3); state.deck = []; state.trumpSuit = 4;
  state.players[0].hand = [new Card(7, 1), new Card(9, 3)];
  state.players[1].hand = [new Card(10, 1), new Card(6, 2), new Card(8, 2)];
  state.players[2].hand = [new Card(11, 2), new Card(8, 3)];
  playAttack(0, state.players[0].hand[0].id);
  playDefense(1, state.players[1].hand[0].id);
  passAttack(0);
  passAttack(2);
  const passes = state.log.filter(e => e.type === 'pass').map(e => e.seat);
  assert.deepEqual(passes, [0, 2]);
  // The pass lands before the bout result it caused.
  const types = state.log.map(e => e.type);
  assert.ok(types.lastIndexOf('pass') < types.indexOf('bout_defended'));

  // Pile-on: Done is a pass too. Seat 1 attacks seat 2, who takes.
  state.players[1].hand = [new Card(9, 1), new Card(9, 2)];
  state.players[2].hand = [new Card(6, 3), new Card(7, 3), new Card(8, 3)];
  playAttack(1, state.players[1].hand[0].id);
  declareTake(2);
  assert.equal(state.phase, 'pileOn');
  pileOnPass(state.prioritySeat);
  assert.equal(state.log.filter(e => e.type === 'pass').length, 3);
});

// ─── Draw order ────────────────────────────────────────────────────────────

test('draw order: attacker → contributors (in contribution order) → defender last', () => {
  newGame('ai', 3);
  state.trumpSuit = 4;
  // Small deterministic deck of 9 cards we know the top of.
  state.deck = [
    new Card(6,1), new Card(6,2), new Card(6,3),
    new Card(10,1), new Card(10,2), new Card(10,3),
    new Card(11,1), new Card(11,2), new Card(11,3)
  ];
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  // Everyone empty to start — draw fills each to 6 in order.
  for (const p of state.players) p.hand = [];

  // Play a trivial bout: 0 attacks 7♠, 2 throws on 7♣ (contributor), 1 defends both, attacker+contributor pass.
  state.players[0].hand = [new Card(7, 1)];
  state.players[1].hand = [new Card(9, 1), new Card(9, 2)];
  state.players[2].hand = [new Card(7, 2)];

  playAttack(0, state.players[0].hand[0].id);       // 0 → attacks
  playDefense(1, state.players[1].hand[0].id);      // 1 beats
  // Now priority back to 0. Seat 0 is empty, so passes.
  passAttack(0);
  // Now priority on seat 2 (right-of-defender).
  playAttack(2, state.players[2].hand[0].id);       // 2 throws 7♣
  playDefense(1, state.players[1].hand[0].id);      // 1 beats with 9♣
  // Both attackers pass → defended.
  passAttack(0);
  passAttack(2);

  // Draw order is attacker(0) → contributor(2) → defender(1).
  // Deck popped LIFO: 11♠,11♣,11♦,10♠,10♣,10♦,6♠,6♣,6♦
  // Seat 0 draws to 6: pops 6 from top. Gets [11♠,11♣,11♦,10♠,10♣,10♦]
  // Seat 2 draws to 6: 3 remain in deck, plus currently 0 in hand → seat 2 ends with 3.
  // Seat 1 already had 0 cards, deck empty → 0.
  assert.equal(state.players[0].hand.length, 6);
  assert.equal(state.players[2].hand.length, 3);
  assert.equal(state.players[1].hand.length, 0);
});

// ─── Elimination & game over ───────────────────────────────────────────────

test('elimination: empty hand + empty deck → isOut; last standing is Durak', () => {
  newGame('ai', 2);
  state.deck = [];
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  state.players[0].hand = [new Card(14, 1)]; // ace
  state.players[1].hand = [new Card(7, 1)];  // 7 of spades (different suit too)
  state.trumpSuit = 4;

  playAttack(0, state.players[0].hand[0].id);  // 14♠
  // Defender can't beat with 7♠
  declareTake(1);
  // Seat 0 has no cards to pile on → endBout('taken')
  // Seat 1 now has [7♠, 14♠], seat 0 has 0 cards and deck empty → isOut
  assert.equal(state.players[0].isOut, true);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.winnerOutcome.kind, 'durak');
});

// ─── isTrump ────────────────────────────────────────────────────────────────

test('isTrump: matches state.trumpSuit', () => {
  newGame('ai', 2);
  state.trumpSuit = 3;
  assert.equal(isTrump(3), true);
  assert.equal(isTrump('3'), true);
  assert.equal(isTrump(1), false);
});

// ─── Perevodnoy (transfer) ──────────────────────────────────────────────────

// 3-player board mid-game with perevodnoy on: seat 0 attacked seat 1 with 6♠.
function setupTransferBoard() {
  newGame('ai', 3);
  state.deck = [];
  state.trumpSuit = 4;
  state.variantPerevodnoy = true;
  state.variantFirstTransfer = false;
  state.attacksThisGame = 5; // not the game's first bout
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 1;
  state.phase = 'playing';
  state.field.attacks = [new Card(6, 1)];
  state.field.defenses = [null];
  state.contributionOrder = [0];
  state.players[0].hand = [new Card(12, 3)];
  state.players[1].hand = [new Card(6, 2), new Card(9, 2), new Card(12, 2)];
  state.players[2].hand = [new Card(7, 1), new Card(9, 1), new Card(10, 1), new Card(12, 1)];
}

test('legalTransfer: same-rank card yes, different rank no', () => {
  setupTransferBoard();
  assert.equal(legalTransfer(1, state.players[1].hand[0]), true);  // 6♣
  assert.equal(legalTransfer(1, state.players[1].hand[1]), false); // 9♣
});

test('legalTransfer: disabled when perevodnoy variant is off', () => {
  setupTransferBoard();
  state.variantPerevodnoy = false;
  assert.equal(legalTransfer(1, state.players[1].hand[0]), false);
});

test('legalTransfer: illegal once any defense is on the field', () => {
  setupTransferBoard();
  state.field.attacks.push(new Card(6, 3));
  state.field.defenses = [new Card(9, 1), null];
  assert.equal(legalTransfer(1, state.players[1].hand[0]), false);
});

test('legalTransfer: illegal when next player cannot cover the grown attack', () => {
  setupTransferBoard();
  state.players[2].hand = [new Card(12, 1)]; // 1 card < attacks(1) + 1
  assert.equal(legalTransfer(1, state.players[1].hand[0]), false);
});

test('legalTransfer: first-bout transfer gated by variantFirstTransfer', () => {
  setupTransferBoard();
  state.attacksThisGame = 1;
  assert.equal(legalTransfer(1, state.players[1].hand[0]), false);
  state.variantFirstTransfer = true;
  assert.equal(legalTransfer(1, state.players[1].hand[0]), true);
});

test('playTransfer: transferrer becomes attacker, next seat defends both cards', () => {
  setupTransferBoard();
  assert.equal(playTransfer(1, state.players[1].hand[0].id), true); // 6♣ across
  assert.equal(state.attackerSeat, 1);
  assert.equal(state.defenderSeat, 2);
  assert.equal(state.prioritySeat, 2);
  assert.equal(state.field.attacks.length, 2);
  assert.deepEqual(state.field.defenses, [null, null]);
  // contributionOrder must keep seat 0 (threw the original attack, set up by
  // setupTransferBoard as [0]) AND gain seat 1 (the transferrer) — dropping
  // either one means that seat never draws back up to 6 after the bout ends.
  assert.deepEqual(state.contributionOrder, [0, 1]);
});

test('post-transfer draw regression: original attacker redraws to 6, not just the transferrer/defender', () => {
  // Reproduces Yev's reported bug: after a perevodnoy transfer, the seat that
  // threw the original attack card was silently dropped from the draw phase
  // and never refilled to 6 for the rest of the game.
  newGame('ai', 3);
  state.trumpSuit = 4;
  state.variantPerevodnoy = true;
  state.variantFirstTransfer = false;
  state.attacksThisGame = 5;
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  // Plenty of cards so everyone reaches 6 regardless of draw order — this
  // test is about who gets INCLUDED in the draw phase, not draw order.
  state.deck = [];
  for (var i = 0; i < 20; i++) state.deck.push(new Card(9, 1));

  // Everyone starts short of 6 so the draw phase has visible work to do.
  state.players[0].hand = [new Card(6, 1)];                                   // attacker: plays 6♠
  state.players[1].hand = [new Card(6, 2), new Card(12, 3)];                  // transfers 6♣, keeps Q♦
  state.players[2].hand = [new Card(10, 1), new Card(10, 2), new Card(7, 3)]; // 10♠ beats 6♠, 10♣ beats 6♣

  playAttack(0, state.players[0].hand[0].id);        // seat 0 attacks 6♠
  assert.equal(playTransfer(1, state.players[1].hand[0].id), true); // seat 1 transfers 6♣
  // Field now: 6♠, 6♣ — both open. Seat 2 must defend both.
  assert.equal(playDefense(2, state.players[2].hand[0].id), true); // 10♠ beats 6♠
  assert.equal(playDefense(2, state.players[2].hand[0].id), true); // 10♣ beats 6♣ (hand shifted after splice)
  // Field fully defended → priority back to the attacker (seat 1, per transfer semantics).
  assert.equal(passAttack(1), true); // seat 1 declines to add more...
  assert.equal(state.prioritySeat, 0); // ...priority passes to the other contributor
  assert.equal(passAttack(0), true);   // seat 0 also declines → bout ends 'defended'
  assert.equal(state.phase, 'playing'); // endBout ran and dealt the next bout

  assert.equal(state.players[0].hand.length, 6); // <- was stuck below 6 before the fix
  assert.equal(state.players[1].hand.length, 6);
  assert.equal(state.players[2].hand.length, 6);
});

test('post-transfer: defender keeps priority until every attack is covered (deadlock regression)', () => {
  setupTransferBoard();
  playTransfer(1, state.players[1].hand[0].id); // field: 6♠, 6♣ — both open
  // Seat 2 covers the first attack; one attack is still open, so priority
  // must STAY with the defender (the old code handed it to the attacker, who
  // could neither add a card nor pass → the game hung).
  assert.equal(playDefense(2, state.players[2].hand[0].id), true); // 7♠ on 6♠
  assert.equal(state.prioritySeat, 2);
  assert.equal(state.defenderSeat, 2);
  // Covering the last open attack hands priority back to the attacker...
  const sevenClubs = new Card(7, 2);
  state.players[2].hand.push(sevenClubs);
  assert.equal(playDefense(2, sevenClubs.id), true); // 7♣ on 6♣
  assert.equal(state.prioritySeat, 1);
  // ...whose pass is legal again now that the field is fully defended.
  assert.equal(passAttack(1), true);
});

test('post-transfer: defense may cover ANY open attack, not just the first', () => {
  setupTransferBoard();
  playTransfer(1, state.players[1].hand[0].id); // field: 6♠, 6♣ — both open
  const eightClubs = new Card(8, 2);
  state.players[2].hand = [eightClubs, new Card(7, 1), new Card(12, 1)];
  // 8♣ cannot beat 6♠ (attacks[0]) but beats 6♣ (attacks[1]).
  assert.equal(legalDefense(2, eightClubs), true);
  assert.equal(defenseTargetIndex(eightClubs), 1);
  assert.equal(playDefense(2, eightClubs.id), true);
  assert.equal(state.field.defenses[0], null);
  assert.equal(state.field.defenses[1].id, eightClubs.id);
  assert.equal(state.prioritySeat, 2); // first attack still open
});

test('tap-to-target (p1-22): defenseTargets lists every open attack a card beats', () => {
  setupTransferBoard();
  playTransfer(1, state.players[1].hand[0].id); // field: 6♠, 6♣ — both open
  const sevenHearts = new Card(7, 4);           // trump: beats both
  const eightClubs = new Card(8, 2);            // beats 6♣ only
  assert.deepEqual(defenseTargets(sevenHearts), [0, 1]);
  assert.deepEqual(defenseTargets(eightClubs), [1]);
  state.field.defenses[1] = new Card(9, 2);     // cover 6♣
  assert.deepEqual(defenseTargets(sevenHearts), [0]);
});

test('tap-to-target (p1-22): playDefense lands on the chosen attack, and refuses one it cannot cover', () => {
  setupTransferBoard();
  playTransfer(1, state.players[1].hand[0].id); // field: 6♠, 6♣ — both open
  const sevenHearts = new Card(7, 4);
  const eightClubs = new Card(8, 2);
  state.players[2].hand = [sevenHearts, eightClubs, new Card(12, 1)];
  assert.equal(playDefense(2, eightClubs.id, 0), false);   // 8♣ can't beat 6♠
  assert.equal(playDefense(2, sevenHearts.id, 1), true);   // trump picked for the SECOND attack
  assert.equal(state.field.defenses[0], null);
  assert.equal(state.field.defenses[1].id, sevenHearts.id);
  assert.equal(playDefense(2, eightClubs.id, 1), false);   // already covered
  // Without a target the default is unchanged: first open attack it beats.
  state.players[2].hand.push(new Card(10, 1));
  assert.equal(playDefense(2, '101'), true);
  assert.equal(state.field.defenses[0].id, '101');
});

test('post-transfer AI: takes when the first open attack has no beater', () => {
  setupTransferBoard();
  global.localStorage.setItem('durak_difficulty', 'normal');
  playTransfer(1, state.players[1].hand[0].id); // field: 6♠, 6♣ — both open
  // AI seat 2 can only beat the second attack — the bout is unwinnable.
  state.players[2].hand = [new Card(8, 2), new Card(12, 3), new Card(9, 3)];
  // Attacker seat 1 holds a rank match (and the taker's hand leaves room
  // under the pile-on cap) so declareTake settles at pileOn.
  state.players[1].hand = [new Card(6, 3), new Card(12, 2)];
  _test_aiTurn(2);
  assert.equal(state.phase, 'pileOn');
});

test('AI defender transfers with a non-trump same-rank card', () => {
  setupTransferBoard();
  global.localStorage.setItem('durak_difficulty', 'normal');
  _test_aiTurn(1); // holds 6♣ — non-trump transfer available
  assert.equal(state.attackerSeat, 1);
  assert.equal(state.defenderSeat, 2);
  assert.equal(state.field.attacks.length, 2);
});

// ─── Finishing placements ───────────────────────────────────────────────────

test('finishOrder: winner first, durak appended last', () => {
  newGame('ai', 2);
  state.deck = [];
  state.trumpSuit = 4;
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 0;
  state.phase = 'playing';
  state.field.attacks = []; state.field.defenses = [];
  state.contributionOrder = [];
  state.players[0].hand = [new Card(14, 1)];
  state.players[1].hand = [new Card(7, 1)];

  playAttack(0, state.players[0].hand[0].id);
  declareTake(1); // no pile-on possible → bout resolves, seat 0 empties out
  assert.equal(state.phase, 'gameover');
  assert.deepEqual(state.finishOrder, [0, 1]);
  assert.equal(state.players[1].isOut, false); // seat 1 is the durak
});

// ─── AI Difficulty Logic (`_test_aiTurn`) ───────────────────────────────────

function setupAiBoard() {
  newGame('ai', 2);
  state.deck = []; // Endgame
  state.trumpSuit = 4;
  state.attackerSeat = 0; state.defenderSeat = 1; state.prioritySeat = 1;
  state.phase = 'playing';
  state.field.attacks = [new Card(6, 1)]; // 6 of Spades
  state.field.defenses = [null];
  state.contributionOrder = [];
}

test('AI Normal: Greedily uses a high trump if it is the only legal defense (endgame)', () => {
  setupAiBoard();
  global.localStorage.setItem('durak_difficulty', 'normal');
  // AI is defender. Hand has no spades. Has a low trump (10♥) and high trump (14♥).
  state.players[1].hand = [new Card(10, 4), new Card(14, 4)];
  _test_aiTurn(1);
  
  // Normal AI picks the CHEAPEST trump (10♥).
  // Verify field defense.
  assert.equal(state.field.defenses[0].value, 10);
});

test('AI Hard: Takes instead of spending a high trump on a low attack when hand is comfortable', () => {
  setupAiBoard();
  global.localStorage.setItem('durak_difficulty', 'hard');
  // AI is defender. Hand has no spades. Hand has high trump (11♥).
  // The attack is a weak 6♠. The AI has 5 cards total, very comfortable.
  state.players[1].hand = [new Card(11, 4), new Card(7, 2), new Card(8, 2), new Card(9, 2), new Card(10, 2)];
  // Attacker needs a matching-rank card so declareTake settles at 'pileOn'
  // instead of immediately auto-resolving via endBout (no eligible contributor).
  state.players[0].hand = [new Card(6, 2)];
  _test_aiTurn(1);
  
  // Hard AI should declare 'Take' rather than wasting an 11-Trump on a 6-Attack.
  // When 'declareTake' happens, the phase changes to 'pileOn'.
  assert.equal(state.phase, 'pileOn');
  assert.equal(state.field.defenses[0], null);
});

test('AI Hard: Protects self in endgame by defending with highest trump if forced', () => {
  setupAiBoard();
  global.localStorage.setItem('durak_difficulty', 'hard');
  // Provide NO cards to draw. AI has NO other cards except a trump.
  // Attack is 6♠. AI has 11♥.
  // Because deck is empty, AI must defend to drop cards and avoid being Durak.
  state.players[1].hand = [new Card(11, 4)];
  _test_aiTurn(1);
  
  // Hard AI should defend because survival depends on it.
  assert.equal(state.phase, 'playing'); // Did not take
  assert.equal(state.field.defenses[0].value, 11);
});

test('speedMultiplier: slow/normal/fast scale the Auto Play delay distinctly (p2-27)', () => {
  assert.equal(speedMultiplier('slow'), 2);
  assert.equal(speedMultiplier('normal'), 1);
  assert.equal(speedMultiplier('fast'), 0.3);
  assert.equal(speedMultiplier(undefined), 1); // unknown/missing speed falls back to normal pacing
});

// ─── Pacing: a forced AI move doesn't "think" (p1-55) ───────────────────────

test('aiThinkMs: a forced Pass/Done/Take is a short beat; a real decision takes 400–700ms', () => {
  assert.equal(aiThinkMs(true, 'normal', 0.99), AI_FORCED_MS);
  assert.ok(AI_FORCED_MS < 400);
  assert.equal(aiThinkMs(false, 'normal', 0), 400);
  assert.equal(aiThinkMs(false, 'normal', 0.999), 699);
  assert.ok(aiThinkMs(false, 'normal', 0) > 300, 'must outlast the 300ms card flight');
  assert.equal(aiThinkMs(true, 'fast', 0), Math.round(AI_FORCED_MS * 0.3));   // Watch speed still scales it
});

// ─── Field layout: pairs never overlap and always fit (p1-55) ───────────────

const PHONE = { maxW: 76, minW: 34, gapX: 6, gapY: 10 };

function assertFits(n, w, h, opts) {
  const { cardW, perRow } = fieldLayout(n, w, h, opts);
  const rows = Math.ceil(n / perRow);
  assert.ok(cardW <= opts.maxW, `card ${cardW} wider than the cap ${opts.maxW}`);
  assert.ok(perRow * cardW + (perRow - 1) * opts.gapX <= w, `${n} pairs, ${perRow}/row at ${cardW}px overflow ${w}px wide`);
  assert.ok(rows * pairHeight(cardW) + (rows - 1) * opts.gapY <= h, `${n} pairs, ${rows} rows at ${cardW}px overflow ${h}px tall`);
  return { cardW, perRow, rows };
}

test('fieldLayout: every attack count 1–6 fits a phone field without overlap', () => {
  for (let n = 1; n <= 6; n++) assertFits(n, 330, 320, PHONE);
});

test('fieldLayout: a few pairs keep full-size cards in one row', () => {
  const r = assertFits(3, 330, 320, PHONE);
  assert.equal(r.cardW, 76);
  assert.equal(r.rows, 1);
});

test('fieldLayout: six pairs on a narrow phone wrap to two rows rather than shrink to slivers', () => {
  const r = assertFits(6, 330, 320, PHONE);
  assert.equal(r.rows, 2);
  assert.equal(r.perRow, 3);   // balanced, 3 + 3
  assert.ok(r.cardW >= 70, 'cards too small: ' + r.cardW);
});

test('fieldLayout: a short landscape field keeps all six pairs in one row', () => {
  const r = assertFits(6, 620, 150, PHONE);
  assert.equal(r.rows, 1);
  assert.ok(r.cardW >= 50, 'cards too small: ' + r.cardW);
});

test('fieldLayout: no room at all falls back to the minimum width, never below', () => {
  assert.equal(fieldLayout(6, 100, 60, PHONE).cardW, PHONE.minW);
  assert.equal(fieldLayout(0, 330, 320, PHONE).cardW, PHONE.maxW);
});

test('the turn line names the card to beat and the ranks that may be added (p1-87)', async () => {
  const { yourTurnText } = await import('../games/durak/log.js');
  const { state } = await import('../games/durak/state.js');
  const { Card } = await import('../games/durak/constants.js');
  Object.assign(state, { players: [{ name: 'You' }, { name: 'CPU 1' }, { name: 'CPU 2' }], defenderSeat: 1, field: { attacks: [], defenses: [] } });
  assert.equal(yourTurnText(0), 'Your attack on CPU 1 — play any card');
  state.field = { attacks: [new Card(9, 1), new Card(9, 2)], defenses: [new Card(12, 1), null] };
  assert.equal(yourTurnText(0), 'Add another 9 or Q, or Pass');
  assert.equal(yourTurnText(1), 'Defend — beat 9♣ or Take');
  state.field.defenses[0] = null;
  assert.equal(yourTurnText(1), 'Defend — beat 2 cards or Take');
});
